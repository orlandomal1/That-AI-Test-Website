/**
 * POST /api/contact: the contact form's one server route. Rendered on demand on Vercel; every
 * other page stays prerendered.
 *
 * Accepts JSON or a form post (urlencoded or multipart). Order of checks: rate limit (every
 * attempt counts), honeypot, field validation, then one email through Resend.
 */
import type { APIRoute } from 'astro';
import { CONTACT_FROM, CONTACT_TO, RESEND_API_KEY, RESEND_API_URL } from 'astro:env/server';
import { contact, site } from '../../site.config';
import { rateLimited, send, validate } from '../../lib/contact';

export const prerender = false;

const MAX_BYTES = 20_000;

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

async function readBody(request: Request): Promise<Record<string, string> | null> {
  const type = request.headers.get('content-type') ?? '';
  try {
    if (type.includes('application/json')) {
      const data: unknown = await request.json();
      if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
      return Object.fromEntries(
        Object.entries(data).map(([k, v]) => [k, typeof v === 'string' ? v : '']),
      );
    }
    if (type.includes('application/x-www-form-urlencoded') || type.includes('multipart/form-data')) {
      const form = await request.formData();
      const out: Record<string, string> = {};
      for (const [k, v] of form) if (typeof v === 'string') out[k] = v;
      return out;
    }
  } catch {
    return null;
  }
  return null;
}

function ipOf(request: Request, clientAddress: () => string): string {
  try {
    return clientAddress();
  } catch {
    return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  }
}

function samePagePath(request: Request): string {
  try {
    const ref = new URL(request.headers.get('referer') ?? '');
    return ref.origin === new URL(request.url).origin ? ref.pathname : '';
  } catch {
    return '';
  }
}

export const POST: APIRoute = async (ctx) => {
  const { request } = ctx;
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES)
    return json(413, { ok: false, error: 'too_large' });

  if (rateLimited(ipOf(request, () => ctx.clientAddress)))
    return json(429, { ok: false, error: 'rate_limited' });

  const input = await readBody(request);
  if (!input) return json(400, { ok: false, error: 'bad_request' });

  // The page the form was on: the form's own hidden field, else a same-origin referrer.
  if (!input.page) input.page = samePagePath(request);

  const verdict = validate(input, site.url);
  if (!verdict.ok && verdict.reason === 'trap') return json(400, { ok: false, error: 'rejected' });
  if (!verdict.ok) return json(400, { ok: false, error: 'invalid', fields: verdict.fields });

  if (!RESEND_API_KEY || !CONTACT_FROM) {
    console.error('contact: RESEND_API_KEY or CONTACT_FROM is not set');
    return json(503, { ok: false, error: 'not_configured' });
  }

  const sent = await send(verdict.enquiry, site.url, {
    apiKey: RESEND_API_KEY,
    from: CONTACT_FROM,
    to: CONTACT_TO ?? contact.email,
    apiUrl: RESEND_API_URL,
  });
  return sent ? json(200, { ok: true }) : json(502, { ok: false, error: 'send_failed' });
};

export const ALL: APIRoute = () =>
  new Response(null, { status: 405, headers: { Allow: 'POST' } });
