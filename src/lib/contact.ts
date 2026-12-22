/**
 * The contact form's server side: validation, the honeypot, the per-IP rate limit and the one
 * email sent through Resend. The endpoint (src/pages/api/contact.ts) only parses the request and
 * shapes the response; everything that decides lives here.
 *
 * Nothing secret is in the repo. RESEND_API_KEY and CONTACT_FROM come from the environment
 * (Vercel project settings in production, .env locally). See .env.example.
 */

export const FIELDS = ['name', 'email', 'company', 'website', 'project'] as const;
export type Field = (typeof FIELDS)[number];

/** The honeypot's field name. Hidden from people; a filled one means a bot. */
export const TRAP = 'nickname';

export interface Enquiry {
  name: string;
  email: string;
  company: string;
  /** Normalised to a full URL, or '' when left blank. */
  website: string;
  project: string;
  /** Path of the page the form was on, e.g. '/contact'; '' when not known. */
  page: string;
}

export type Verdict =
  | { ok: true; enquiry: Enquiry }
  | { ok: false; reason: 'trap' }
  | { ok: false; reason: 'invalid'; fields: Partial<Record<Field, string>> };

const LIMITS = { name: 200, email: 254, company: 200, website: 2048, project: 5000 } as const;

// Deliberately plain: one @, no spaces, a dot in the domain. The reply is the real test.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Name and company go into the subject line; a line break there would be a header injection.
const LINE_BREAK = /[\r\n]/;

/** "example.com" and "https://example.com" both become "https://example.com/". '' when invalid. */
export function normaliseWebsite(raw: string): string {
  const v = raw.trim();
  if (!v) return '';
  const withScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    if (!url.hostname.includes('.') || url.username || url.password) return '';
    return url.href;
  } catch {
    return '';
  }
}

/** Only a site path ("/contact") is kept. '' when the request did not say, or sent anything else. */
function normalisePage(raw: string, site: string): string {
  const v = raw.trim();
  if (!/^\/(?!\/)/.test(v)) return '';
  try {
    return new URL(v, site).pathname;
  } catch {
    return '';
  }
}

export function validate(input: Record<string, string>, site: string): Verdict {
  if ((input[TRAP] ?? '') !== '') return { ok: false, reason: 'trap' };

  const v = (k: Field) => (input[k] ?? '').trim();
  const fields: Partial<Record<Field, string>> = {};

  const name = v('name');
  if (!name) fields.name = 'Enter your name.';
  else if (LINE_BREAK.test(name)) fields.name = 'Keep your name on one line.';
  else if (name.length > LIMITS.name) fields.name = 'Enter a shorter name.';

  const email = v('email');
  if (!email) fields.email = 'Enter your email address.';
  else if (email.length > LIMITS.email || !EMAIL.test(email))
    fields.email = 'Enter an email address like name@company.com.';

  const company = v('company');
  if (!company) fields.company = 'Enter your company name.';
  else if (LINE_BREAK.test(company)) fields.company = 'Keep the company name on one line.';
  else if (company.length > LIMITS.company) fields.company = 'Enter a shorter company name.';

  const rawSite = v('website');
  const website = normaliseWebsite(rawSite);
  if (rawSite && (!website || website.length > LIMITS.website))
    fields.website = 'Enter a web address like company.com.';

  const project = v('project');
  if (!project) fields.project = "Say a line about what you're working on.";
  else if (project.length > LIMITS.project) fields.project = 'Keep it under 5,000 characters.';

  if (Object.keys(fields).length) return { ok: false, reason: 'invalid', fields };
  return {
    ok: true,
    enquiry: { name, email, company, website, project, page: normalisePage(input.page ?? '', site) },
  };
}

/**
 * Five attempts per IP per rolling hour. In memory, so it holds per server instance: Vercel
 * reuses warm instances, but a burst spread across cold starts can get past it. Enough to stop
 * one person or one script hammering the form; not a guarantee against a distributed flood.
 */
export const RATE = { max: 5, windowMs: 60 * 60 * 1000 } as const;
const hits = new Map<string, number[]>();

export function rateLimited(ip: string, now = Date.now()): boolean {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE.windowMs);
  if (recent.length >= RATE.max) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  // Keep the map from growing without bound on a long-lived instance.
  if (hits.size > 5000) {
    for (const [key, times] of hits) if (times.every((t) => now - t >= RATE.windowMs)) hits.delete(key);
  }
  return false;
}

export function subjectFor(e: Enquiry): string {
  return `Website enquiry from ${e.name}, ${e.company}`;
}

export function bodyFor(e: Enquiry, site: string): string {
  return [
    `Name: ${e.name}`,
    `Email: ${e.email}`,
    `Company name: ${e.company}`,
    `Company website: ${e.website || '(not given)'}`,
    `Page: ${e.page ? new URL(e.page, site).href : '(not known)'}`,
    '',
    "What you're working on:",
    e.project,
  ].join('\n');
}

export interface MailConfig {
  apiKey: string;
  from: string;
  to: string;
  /** Resend's API root. Only overridden by the local test harness. */
  apiUrl?: string;
}

/** One email through Resend. Resolves true when Resend accepted it. */
export async function send(e: Enquiry, site: string, cfg: MailConfig): Promise<boolean> {
  try {
    const res = await fetch(`${cfg.apiUrl ?? 'https://api.resend.com'}/emails`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: cfg.from,
        to: [cfg.to],
        reply_to: e.email,
        subject: subjectFor(e),
        text: bodyFor(e, site),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error('contact: Resend refused the send', res.status, await res.text());
    return res.ok;
  } catch (err) {
    console.error('contact: Resend request failed', err);
    return false;
  }
}
