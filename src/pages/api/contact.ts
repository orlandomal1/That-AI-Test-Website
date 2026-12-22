/**
 * POST /api/contact: the contact form's one server route. Rendered on demand on Vercel; every
 * other page stays prerendered.
 *
 * Accepts JSON or a form post (urlencoded or multipart). Order of checks: rate limit (every
 * attempt counts), honeypot, field validation, then one email through Resend.
 *
 * The page's script asks for JSON (Accept: application/json) and gets it. A plain form post,
 * from a browser without JavaScript, gets 303 to the contact page in the matching state:
 * /contact/sent, /contact/error or /contact/invalid.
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

type Outcome = 'sent' | 'error' | 'invalid';

export const POST: APIRoute = async (ctx) => {
  const { request } = ctx;
  const wantsJson =
    (request.headers.get('accept') ?? '').includes('application/json') ||
    (request.headers.get('content-type') ?? '').includes('application/json');

  const reply = (status: number, outcome: Outcome, body: Record<string, unknown>) =>
    wantsJson
      ? json(status, body)
      : new Response(null, {
          status: 303,
          headers: { Location: `/contact/${outcome}`, 'Cache-Control': 'no-store' },
        });

  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES)
    return reply(413, 'invalid', { ok: false, error: 'too_large' });

  if (rateLimited(ipOf(request, () => ctx.clientAddress)))
    return reply(429, 'error', { ok: false, error: 'rate_limited' });

  const input = await readBody(request);
  if (!input) return reply(400, 'invalid', { ok: false, error: 'bad_request' });

  // The page the form was on: the form's own hidden field, else a same-origin referrer.
  if (!input.page) input.page = samePagePath(request);

  const verdict = validate(input, site.url);
  if (!verdict.ok && verdict.reason === 'trap')
    return reply(400, 'error', { ok: false, error: 'rejected' });
  if (!verdict.ok)
    return reply(400, 'invalid', { ok: false, error: 'invalid', fields: verdict.fields });

  if (!RESEND_API_KEY || !CONTACT_FROM) {
    console.error('contact: RESEND_API_KEY or CONTACT_FROM is not set');
    return reply(503, 'error', { ok: false, error: 'not_configured' });
  }

  const sent = await send(verdict.enquiry, site.url, {
    apiKey: RESEND_API_KEY,
    from: CONTACT_FROM,
    to: CONTACT_TO ?? contact.email,
    apiUrl: RESEND_API_URL,
  });
  return sent
    ? reply(200, 'sent', { ok: true })
    : reply(502, 'error', { ok: false, error: 'send_failed' });
};

export const ALL: APIRoute = () =>
  new Response(null, { status: 405, headers: { Allow: 'POST' } });
