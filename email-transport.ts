import nodemailer from 'nodemailer';
import { Resend } from 'resend';

export const SITE_NAME = 'DREAM APPLY BD';
const DEFAULT_ADMIN_EMAIL = 'hshasan24356@gmail.com';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type EmailProviderName = 'gmail' | 'resend';

export interface EmailProviderStatus {
  configured: boolean;
  gmail: boolean;
  resend: boolean;
}

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
  dedupeKey?: string;
}

export interface SendEmailResult {
  configured: boolean;
  sent: boolean;
  provider?: EmailProviderName;
  sandboxRestricted?: boolean;
  deduplicated?: boolean;
  error?: string;
}

// Short-lived in-memory guard to avoid accidental duplicate sends for the exact same event
// within the same server/function instance (only records SUCCESSFUL sends).
const sentDedupeMap = new Map<string, number>();
const DEDUPE_TTL_MS = 2 * 60 * 1000;

function wasRecentlySent(key?: string): boolean {
  if (!key) return false;
  const now = Date.now();
  const prev = sentDedupeMap.get(key);
  if (prev && now - prev < DEDUPE_TTL_MS) {
    return true;
  }
  return false;
}

function markSent(key?: string): void {
  if (!key) return;
  const now = Date.now();
  sentDedupeMap.set(key, now);
  if (sentDedupeMap.size > 2000) {
    for (const [k, ts] of sentDedupeMap.entries()) {
      if (now - ts >= DEDUPE_TTL_MS) {
        sentDedupeMap.delete(k);
      }
    }
  }
}

export function isValidEmailAddress(email?: string): boolean {
  return Boolean(email && EMAIL_REGEX.test(email.trim()));
}

export function getAdminEmail(): string {
  const configured = process.env.ADMIN_EMAIL?.trim();
  if (configured && isValidEmailAddress(configured)) {
    return configured;
  }
  return DEFAULT_ADMIN_EMAIL;
}

function getGmailConfig(): { user: string; pass: string } | null {
  const user = process.env.GMAIL_USER?.trim() || '';
  // Google displays 16-char App Passwords with spaces; strip whitespace safely
  const pass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
  if (!user || !pass || !isValidEmailAddress(user)) {
    return null;
  }
  return { user, pass };
}

function getResendConfig(): { apiKey: string; fromEmail: string; hasCustomDomain: boolean } | null {
  const apiKey = process.env.RESEND_API_KEY?.trim() || '';
  if (!apiKey) return null;
  const customFrom = process.env.RESEND_FROM_EMAIL?.trim() || '';
  const hasCustomDomain = Boolean(customFrom && !/onboarding@resend\.dev/i.test(customFrom));
  return {
    apiKey,
    fromEmail: customFrom || `${SITE_NAME} <onboarding@resend.dev>`,
    hasCustomDomain,
  };
}

export function getEmailProviderStatus(): EmailProviderStatus {
  const gmail = Boolean(getGmailConfig());
  const resend = Boolean(getResendConfig());
  return {
    configured: gmail || resend,
    gmail,
    resend,
  };
}

function sanitizeSecretText(message: string, secrets: string[]): string {
  let safe = message;
  for (const s of secrets) {
    if (s && s.length >= 4) {
      safe = safe.split(s).join('[REDACTED]');
    }
  }
  return safe;
}

function formatGmailError(err: unknown, appPassword: string): string {
  const raw = err instanceof Error ? err.message : String(err || 'Gmail SMTP delivery failed.');
  const safe = sanitizeSecretText(raw, [appPassword]);
  const code = (err as { code?: string; responseCode?: number })?.code || '';
  const respCode = (err as { responseCode?: number })?.responseCode;

  if (code === 'EAUTH' || respCode === 535 || /invalid login|username and password not accepted|badcredentials/i.test(safe)) {
    return 'Gmail SMTP authentication failed. Please use a valid 16-character Gmail App Password (with 2-Step Verification enabled) in GMAIL_APP_PASSWORD.';
  }
  if (code === 'ETIMEDOUT' || code === 'ECONNECTION' || code === 'ESOCKET') {
    return 'Could not connect to Gmail SMTP server (smtp.gmail.com:465). Please check network access and try again.';
  }
  return safe || 'Gmail SMTP delivery failed.';
}

async function sendViaGmail(
  cfg: { user: string; pass: string },
  input: SendEmailInput
): Promise<{ ok: boolean; error?: string }> {
  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  try {
    await transporter.sendMail({
      from: `"${SITE_NAME}" <${cfg.user}>`,
      to: input.to.trim(),
      subject: input.subject,
      html: input.html,
      replyTo: input.replyTo && isValidEmailAddress(input.replyTo) ? input.replyTo.trim() : undefined,
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: formatGmailError(err, cfg.pass) };
  }
}

async function sendViaResend(
  cfg: { apiKey: string; fromEmail: string },
  input: SendEmailInput
): Promise<{ ok: boolean; sandboxRestricted?: boolean; error?: string }> {
  const resend = new Resend(cfg.apiKey);
  try {
    const result = await resend.emails.send({
      from: cfg.fromEmail,
      to: [input.to.trim()],
      subject: input.subject,
      html: input.html,
      replyTo: input.replyTo && isValidEmailAddress(input.replyTo) ? input.replyTo.trim() : undefined,
    });
    if (result.error) {
      const rawErr = sanitizeSecretText(result.error.message || 'Resend delivery failed.', [cfg.apiKey]);
      const isSandbox = /only send testing emails|verify a domain|invalid `to` field/i.test(rawErr);
      return {
        ok: false,
        sandboxRestricted: isSandbox,
        error: isSandbox
          ? `Resend domain verification required (${cfg.fromEmail} can only send to your own Resend account email). Set RESEND_FROM_EMAIL with a verified domain or configure GMAIL_USER and GMAIL_APP_PASSWORD.`
          : rawErr,
      };
    }
    return { ok: true };
  } catch (err) {
    const rawErr = err instanceof Error ? err.message : 'Resend delivery failed.';
    return { ok: false, error: sanitizeSecretText(rawErr, [cfg.apiKey]) };
  }
}

/**
 * Sends a single email using the configured provider(s) with safe fallback and zero duplicate sends.
 *
 * Priority rules:
 * 1. If RESEND_API_KEY + custom verified RESEND_FROM_EMAIL are set -> Resend first, Gmail SMTP fallback.
 * 2. Else if GMAIL_USER + GMAIL_APP_PASSWORD are set -> Gmail SMTP first, Resend fallback.
 * 3. Else if RESEND_API_KEY is set -> Resend only.
 *
 * Immediately stops once a provider succeeds so duplicate emails are never sent.
 */
export async function sendEmailWithFallback(input: SendEmailInput): Promise<SendEmailResult> {
  const to = input.to.trim();
  if (!isValidEmailAddress(to)) {
    const status = getEmailProviderStatus();
    return {
      configured: status.configured,
      sent: false,
      error: 'Invalid recipient email address.',
    };
  }

  const gmailCfg = getGmailConfig();
  const resendCfg = getResendConfig();

  if (!gmailCfg && !resendCfg) {
    return {
      configured: false,
      sent: false,
      error:
        'Email service is not configured on the server. Set GMAIL_USER + GMAIL_APP_PASSWORD or RESEND_API_KEY in environment variables.',
    };
  }

  if (wasRecentlySent(input.dedupeKey)) {
    return {
      configured: true,
      sent: true,
      deduplicated: true,
    };
  }

  const order: EmailProviderName[] =
    resendCfg?.hasCustomDomain
      ? gmailCfg
        ? ['resend', 'gmail']
        : ['resend']
      : gmailCfg
        ? resendCfg
          ? ['gmail', 'resend']
          : ['gmail']
        : ['resend'];

  const errors: string[] = [];
  let sandboxRestricted = false;

  for (const provider of order) {
    if (provider === 'gmail' && gmailCfg) {
      const res = await sendViaGmail(gmailCfg, { ...input, to });
      if (res.ok) {
        markSent(input.dedupeKey);
        return {
          configured: true,
          sent: true,
          provider: 'gmail',
        };
      }
      if (res.error) errors.push(`Gmail SMTP: ${res.error}`);
    } else if (provider === 'resend' && resendCfg) {
      const res = await sendViaResend(resendCfg, { ...input, to });
      if (res.ok) {
        markSent(input.dedupeKey);
        return {
          configured: true,
          sent: true,
          provider: 'resend',
        };
      }
      if (res.sandboxRestricted) sandboxRestricted = true;
      if (res.error) errors.push(`Resend: ${res.error}`);
    }
  }

  return {
    configured: true,
    sent: false,
    sandboxRestricted: sandboxRestricted && !gmailCfg,
    error: errors.join(' | ') || 'Email delivery failed.',
  };
}
