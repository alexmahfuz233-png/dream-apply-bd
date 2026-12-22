import {
  SITE_NAME,
  getAdminEmail,
  getEmailProviderStatus,
  isValidEmailAddress,
  sendEmailWithFallback,
} from '../email-transport.ts';

interface DecisionPayload {
  applicationId: string;
  formTitleBn: string;
  formTitleEn: string;
  fullName: string;
  applicantEmail?: string;
  decision: 'approved' | 'rejected';
  reason?: string;
  decidedAt?: string;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

const DEFAULT_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBm1fT5Vpr23QkCjU8tD_XAQJOOt7XGuVw',
  projectId: 'dream-apply-bd',
  firestoreDatabaseId: '(default)',
};

async function verifyAdminFromIdToken(idToken: string): Promise<{ ok: boolean; email?: string; error?: string; status?: number }> {
  const apiKey = process.env.FIREBASE_WEB_API_KEY?.trim() || DEFAULT_FIREBASE_CONFIG.apiKey;
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim() || DEFAULT_FIREBASE_CONFIG.projectId;
  const databaseId = process.env.FIREBASE_DATABASE_ID?.trim() || DEFAULT_FIREBASE_CONFIG.firestoreDatabaseId;

  if (!apiKey || !projectId) {
    return { ok: false, status: 500, error: 'Firebase verification environment variables are missing.' };
  }

  // Verify the Firebase ID token signature & expiration directly via Firebase Auth REST API
  const lookupRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );

  if (!lookupRes.ok) {
    return { ok: false, status: 401, error: 'Invalid or expired authentication token.' };
  }

  const lookupJson = (await lookupRes.json()) as {
    users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
  };
  const authUser = lookupJson.users?.[0];
  if (!authUser?.localId) {
    return { ok: false, status: 401, error: 'Unable to resolve authenticated user.' };
  }

  const email = (authUser.email || '').toLowerCase();

  // Verify /admins/{uid} document exists with role === 'admin' and isActive === true
  const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/admins/${encodeURIComponent(authUser.localId)}`;
  const adminDocRes = await fetch(adminDocUrl, {
    method: 'GET',
    headers: { Authorization: `Bearer ${idToken}` },
  });

  if (!adminDocRes.ok) {
    return {
      ok: false,
      status: 403,
      error: `Admin document admins/${authUser.localId} could not be verified (HTTP ${adminDocRes.status}).`,
    };
  }

  const adminDoc = (await adminDocRes.json()) as {
    fields?: {
      role?: { stringValue?: string };
      isActive?: { booleanValue?: boolean };
    };
  };
  const role = adminDoc.fields?.role?.stringValue;
  const isActive = adminDoc.fields?.isActive?.booleanValue;

  if (role === 'admin' && isActive === true) {
    return { ok: true, email };
  }

  return {
    ok: false,
    status: 403,
    error: `Admin access requires role="admin" and isActive=true on admins/${authUser.localId}.`,
  };
}

function buildDecisionEmailHtml(data: DecisionPayload): string {
  const isApproved = data.decision === 'approved';
  const accentBg = isApproved ? '#047857' : '#be123c';
  const boxBg = isApproved ? '#ecfdf5' : '#fff1f2';
  const boxBorder = isApproved ? '#a7f3d0' : '#fecdd3';
  const boxText = isApproved ? '#065f46' : '#9f1239';
  const decidedText = data.decidedAt || new Date().toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' });

  const reasonBlock =
    !isApproved && data.reason
      ? `<div style="background:#fff1f2;border:1px solid #fecdd3;border-radius:8px;padding:14px 16px;margin:16px 0;">
           <p style="margin:0;font-size:12px;color:#9f1239;font-weight:700;">বাতিলের কারণ / Rejection Reason</p>
           <p style="margin:6px 0 0;font-size:14px;color:#0f172a;white-space:pre-wrap;">${escapeHtml(data.reason)}</p>
         </div>`
      : '';

  return `<!DOCTYPE html>
<html lang="bn">
<head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;">
    <div style="background:${accentBg};color:#ffffff;padding:22px 26px;">
      <p style="margin:0;font-size:12px;letter-spacing:1.2px;opacity:0.9;">${SITE_NAME}</p>
      <h1 style="margin:6px 0 0;font-size:20px;font-weight:700;">${
        isApproved ? 'আবেদন অনুমোদিত হয়েছে / Application Approved' : 'আবেদন বাতিল করা হয়েছে / Application Rejected'
      }</h1>
    </div>
    <div style="padding:24px 26px;line-height:1.6;font-size:14px;">
      <p style="margin:0 0 12px;">প্রিয় <strong>${escapeHtml(data.fullName)}</strong>,</p>
      <p style="margin:0 0 16px;">${
        isApproved
          ? `অভিনন্দন! আপনার <strong>${escapeHtml(data.formTitleBn)}</strong> (${escapeHtml(data.formTitleEn)}) আবেদনটি অনুমোদন করা হয়েছে।`
          : `দুঃখিত, আপনার <strong>${escapeHtml(data.formTitleBn)}</strong> (${escapeHtml(data.formTitleEn)}) আবেদনটি এই মুহূর্তে অনুমোদন করা সম্ভব হয়নি।`
      }</p>
      <div style="background:${boxBg};border:1px solid ${boxBorder};border-radius:8px;padding:14px 16px;margin-bottom:16px;">
        <p style="margin:0;font-size:12px;color:${boxText};font-weight:600;">আবেদন আইডি / Application ID</p>
        <p style="margin:4px 0 0;font-size:19px;font-weight:700;color:#0f172a;font-family:monospace;">${escapeHtml(data.applicationId)}</p>
        <p style="margin:6px 0 0;font-size:12px;color:#475569;">সিদ্ধান্তের সময়: ${escapeHtml(decidedText)}</p>
      </div>
      ${reasonBlock}
      <p style="margin:0;color:#334155;">সর্বশেষ অবস্থা দেখতে ওয়েবসাইটের <strong>আবেদন ট্র্যাকিং (Application Tracking)</strong> পেজে গিয়ে আপনার আবেদন আইডি ব্যবহার করুন।</p>
    </div>
    <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:14px 26px;font-size:12px;color:#64748b;">
      ${SITE_NAME} — All Forms in One Place
    </div>
  </div>
</body>
</html>`;
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const providerStatus = getEmailProviderStatus();

  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResponse({ configured: providerStatus.configured, sent: false, skipped: false, error: 'Missing Authorization Bearer token.' }, 401);
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    return jsonResponse({ configured: providerStatus.configured, sent: false, skipped: false, error: 'Empty authentication token.' }, 401);
  }

  const verification = await verifyAdminFromIdToken(idToken);
  if (!verification.ok) {
    return jsonResponse(
      {
        configured: providerStatus.configured,
        sent: false,
        skipped: false,
        error: verification.error || 'Unauthorized.',
      },
      verification.status || 403
    );
  }

  let body: DecisionPayload;
  try {
    body = (await req.json()) as DecisionPayload;
  } catch {
    return jsonResponse({ configured: providerStatus.configured, sent: false, skipped: false, error: 'Invalid JSON payload.' }, 400);
  }

  if (
    !body ||
    typeof body.applicationId !== 'string' ||
    !/^[a-zA-Z0-9_-]{6,64}$/.test(body.applicationId) ||
    typeof body.fullName !== 'string' ||
    body.fullName.trim().length < 2 ||
    (body.decision !== 'approved' && body.decision !== 'rejected') ||
    typeof body.formTitleBn !== 'string' ||
    typeof body.formTitleEn !== 'string'
  ) {
    return jsonResponse({ configured: providerStatus.configured, sent: false, skipped: false, error: 'Invalid decision payload.' }, 400);
  }

  if (body.decision === 'rejected' && (!body.reason || !body.reason.trim())) {
    return jsonResponse({ configured: providerStatus.configured, sent: false, skipped: false, error: 'Rejection reason is required.' }, 400);
  }

  const applicantEmail = body.applicantEmail?.trim();
  if (!applicantEmail || !isValidEmailAddress(applicantEmail)) {
    return jsonResponse({
      configured: providerStatus.configured,
      sent: false,
      skipped: true,
    });
  }

  if (!providerStatus.configured) {
    return jsonResponse({
      configured: false,
      sent: false,
      skipped: false,
      error: 'No email service is configured in Netlify environment variables (set GMAIL_USER + GMAIL_APP_PASSWORD or RESEND_API_KEY).',
    });
  }

  const subject =
    body.decision === 'approved'
      ? `[${SITE_NAME}] আবেদন অনুমোদিত হয়েছে — ${body.applicationId}`
      : `[${SITE_NAME}] আবেদন বাতিল করা হয়েছে — ${body.applicationId}`;

  const sendResult = await sendEmailWithFallback({
    to: applicantEmail,
    subject,
    html: buildDecisionEmailHtml({
      applicationId: body.applicationId,
      formTitleBn: body.formTitleBn.slice(0, 160),
      formTitleEn: body.formTitleEn.slice(0, 160),
      fullName: body.fullName.slice(0, 150),
      applicantEmail,
      decision: body.decision,
      reason: body.reason?.trim().slice(0, 500),
      decidedAt: body.decidedAt?.slice(0, 80),
    }),
    replyTo: getAdminEmail(),
    dedupeKey: `${body.applicationId}:decision:${body.decision}`,
  });

  return jsonResponse({
    configured: sendResult.configured,
    sent: sendResult.sent,
    skipped: false,
    provider: sendResult.provider,
    deduplicated: sendResult.deduplicated,
    sandboxRestricted: sendResult.sandboxRestricted,
    error: sendResult.error,
  });
}

export const config = {
  path: '/.netlify/functions/application-decision',
};
