import { getEmailProviderStatus } from '../email-transport.ts';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed.' }), {
      status: 405,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const status = getEmailProviderStatus();
  return new Response(
    JSON.stringify({
      configured: status.configured,
      providers: {
        gmail: status.gmail,
        resend: status.resend,
      },
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
      },
    }
  );
}

export const config = {
  path: '/.netlify/functions/health-email',
};
