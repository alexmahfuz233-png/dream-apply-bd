import { z } from 'zod';
import {
  SITE_NAME,
  getAdminEmail,
  getEmailProviderStatus,
  isValidEmailAddress,
  sendEmailWithFallback,
} from '../email-transport.ts';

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

const NotifyApplicationSchema = z.object({
  applicationId: z.string().min(6).max(64).regex(/^[a-zA-Z0-9_-]+$/),
  formId: z.string().min(2).max(80).regex(/^[a-zA-Z0-9_-]+$/),
  formTitleBn: z.string().min(1).max(160),
  formTitleEn: z.string().min(1).max(160),
  categoryId: z.string().min(2).max(64),
  submittedAt: z.string().max(80).optional(),
  fullName: z.string().min(2).max(150),
  fatherName: z.string().max(150).optional(),
  motherName: z.string().max(150).optional(),
  mobile: z.string().min(7).max(20),
  email: z.string().max(160).optional(),
  dob: z.string().max(30).optional(),
  gender: z.string().max(30).optional(),
  address: z.string().max(400).optional(),
  division: z.string().max(80).optional(),
  district: z.string().max(80).optional(),
  details: z.string().max(2000).optional(),
  customData: z.record(z.string().max(80), z.string().max(500)).optional(),
  sendApplicantConfirmation: z.boolean().optional(),
});

function buildAdminEmailHtml(data: z.infer<typeof NotifyApplicationSchema>): string {
  const row = (label: string, val?: string) =>
    val && val.trim().length > 0
      ? `<tr>
          <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;width:34%;font-size:13px;">${escapeHtml(label)}</td>
          <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:13px;">${escapeHtml(val)}</td>
        </tr>`
      : '';

  const customRows = data.customData
    ? Object.entries(data.customData)
        .filter(([, v]) => v && v.trim().length > 0)
        .map(([k, v]) => row(k, v))
        .join('')
    : '';

  const formattedDate =
    data.submittedAt || new Date().toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' });

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
  <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;">
    <div style="background:#0b4db3;color:#ffffff;padding:22px 26px;">
      <p style="margin:0;font-size:12px;letter-spacing:1.2px;opacity:0.9;">${SITE_NAME}</p>
      <h1 style="margin:6px 0 0;font-size:20px;font-weight:700;">New Application Submitted</h1>
      <p style="margin:6px 0 0;font-size:13px;opacity:0.92;">${escapeHtml(data.formTitleEn)} / ${escapeHtml(data.formTitleBn)}</p>
    </div>
    <div style="padding:24px 26px;">
      <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:14px 16px;margin-bottom:20px;">
        <p style="margin:0;font-size:12px;color:#1e40af;font-weight:600;">Application ID</p>
        <p style="margin:4px 0 0;font-size:18px;font-weight:700;color:#0f2d5c;font-family:monospace;">${escapeHtml(data.applicationId)}</p>
        <p style="margin:6px 0 0;font-size:12px;color:#475569;">Submitted: ${escapeHtml(formattedDate)}</p>
      </div>
      <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:6px;overflow:hidden;">
        ${row('Form Name (EN)', data.formTitleEn)}
        ${row('Form Name (BN)', data.formTitleBn)}
        ${row('Category', data.categoryId)}
        ${row('Full Name', data.fullName)}
        ${row("Father's Name", data.fatherName)}
        ${row("Mother's Name", data.motherName)}
        ${row('Mobile Number', data.mobile)}
        ${row('Email Address', data.email)}
        ${row('Date of Birth', data.dob)}
        ${row('Gender', data.gender)}
        ${row('Division', data.division)}
        ${row('District', data.district)}
        ${row('Address', data.address)}
        ${customRows}
        ${row('Application Details', data.details)}
      </table>
    </div>
    <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:14px 26px;font-size:12px;color:#64748b;">
      Sent automatically by ${SITE_NAME} — All Forms in One Place.
    </div>
  </div>
</body>
</html>`;
}

function buildApplicantConfirmationHtml(data: z.infer<typeof NotifyApplicationSchema>): string {
  const formattedDate =
    data.submittedAt || new Date().toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' });
  return `<!DOCTYPE html>
<html lang="bn">
<head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;">
    <div style="background:#0b4db3;color:#ffffff;padding:22px 26px;">
      <p style="margin:0;font-size:12px;letter-spacing:1.2px;opacity:0.9;">${SITE_NAME}</p>
      <h1 style="margin:6px 0 0;font-size:20px;font-weight:700;">আবেদন সফলভাবে জমা হয়েছে / Application Received</h1>
    </div>
    <div style="padding:24px 26px;line-height:1.6;font-size:14px;">
      <p style="margin:0 0 12px;">প্রিয় <strong>${escapeHtml(data.fullName)}</strong>,</p>
      <p style="margin:0 0 16px;">আপনার <strong>${escapeHtml(data.formTitleBn)}</strong> (${escapeHtml(data.formTitleEn)}) আবেদনটি ${SITE_NAME}-তে সফলভাবে গৃহীত হয়েছে।</p>
      <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:14px 16px;margin-bottom:18px;">
        <p style="margin:0;font-size:12px;color:#1e40af;font-weight:600;">আপনার আবেদন আইডি / Application ID</p>
        <p style="margin:4px 0 0;font-size:20px;font-weight:700;color:#0f2d5c;font-family:monospace;">${escapeHtml(data.applicationId)}</p>
        <p style="margin:6px 0 0;font-size:12px;color:#475569;">জমার তারিখ: ${escapeHtml(formattedDate)}</p>
      </div>
      <p style="margin:0;color:#334155;">আবেদনের অবস্থা জানতে ওয়েবসাইটের <strong>আবেদন ট্র্যাকিং (Application Tracking)</strong> পেজে গিয়ে আপনার আবেদন আইডি ব্যবহার করুন। আপনার ব্যক্তিগত তথ্য সম্পূর্ণ সুরক্ষিত রাখা হয়েছে।</p>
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
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return jsonResponse(
      {
        configured: providerStatus.configured,
        adminEmailSent: false,
        applicantEmailSent: false,
        error: 'Invalid JSON payload.',
      },
      400
    );
  }

  const parsed = NotifyApplicationSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonResponse(
      {
        configured: providerStatus.configured,
        adminEmailSent: false,
        applicantEmailSent: false,
        error: 'Invalid application notification payload.',
      },
      400
    );
  }

  if (!providerStatus.configured) {
    return jsonResponse({
      configured: false,
      adminEmailSent: false,
      applicantEmailSent: false,
      error:
        'Email service is not configured on the server (set GMAIL_USER + GMAIL_APP_PASSWORD or RESEND_API_KEY). Your application is saved safely in the database.',
    });
  }

  const data = parsed.data;
  const adminEmail = getAdminEmail();
  const applicantEmail = data.email?.trim();

  const adminResult = await sendEmailWithFallback({
    to: adminEmail,
    subject: `[${SITE_NAME}] New Application: ${data.formTitleEn} (${data.applicationId})`,
    html: buildAdminEmailHtml(data),
    replyTo: isValidEmailAddress(applicantEmail) ? applicantEmail : undefined,
    dedupeKey: `${data.applicationId}:admin_notify`,
  });

  const adminEmailSent = adminResult.sent;
  const adminError = adminResult.sent ? undefined : adminResult.error;

  let applicantEmailSent = false;
  let applicantError: string | undefined;
  let applicantProvider: string | undefined;

  const wantsConfirmation = data.sendApplicantConfirmation !== false;
  if (wantsConfirmation && isValidEmailAddress(applicantEmail)) {
    const confResult = await sendEmailWithFallback({
      to: applicantEmail!,
      subject: `[${SITE_NAME}] আবেদন গৃহীত হয়েছে / Application Received — ${data.applicationId}`,
      html: buildApplicantConfirmationHtml(data),
      replyTo: adminEmail,
      dedupeKey: `${data.applicationId}:applicant_confirm`,
    });
    applicantEmailSent = confResult.sent;
    applicantProvider = confResult.provider;
    if (!confResult.sent) {
      applicantError = confResult.error;
    }
  }

  return jsonResponse({
    configured: true,
    adminEmailSent,
    applicantEmailSent,
    adminProvider: adminResult.provider,
    applicantProvider,
    error: adminError || applicantError,
    adminError,
    applicantError,
  });
}

export const config = {
  path: '/.netlify/functions/applications-notify',
};
