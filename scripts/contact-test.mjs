/**
 * Checks that /api/contact rejects what it should, without ever sending an email.
 *
 *   node scripts/contact-test.mjs http://localhost:3000
 *   node scripts/contact-test.mjs https://<preview>.vercel.app
 *
 * Every request here fails before the send: a filled honeypot, then invalid fields until the
 * per-IP limit (5 an hour) answers 429. So it is safe against production, but it does use up the
 * calling IP's five attempts for the hour.
 */
const base = (process.argv[2] ?? 'http://localhost:3000').replace(/\/$/, '');
const url = `${base}/api/contact`;
const headers = { 'Content-Type': 'application/json', Accept: 'application/json', Origin: base };

const post = async (body) => {
  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
  return { status: res.status, body: await res.json().catch(() => null) };
};

const checks = [];
const expect = (label, got, status, error) => {
  const ok = got.status === status && got.body?.error === error;
  checks.push(ok);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}: ${got.status} ${JSON.stringify(got.body)}`);
};

const valid = { name: 'Check', email: 'check@example.com', company: 'Check Ltd', project: 'x' };

// 1. Honeypot: an otherwise valid enquiry with the hidden field filled.
expect('honeypot filled', await post({ ...valid, nickname: 'bot' }), 400, 'rejected');

// 2 to 5. Invalid fields: refused, and each one counts toward the limit.
for (let i = 2; i <= 5; i++) expect(`invalid fields (${i} of 5)`, await post({ ...valid, email: 'nope' }), 400, 'invalid');

// 6. The sixth attempt this hour: refused before anything else is looked at.
// Invalid too, so even a broken limiter could not turn this into a real send.
expect('sixth attempt this hour', await post({ ...valid, email: 'nope' }), 429, 'rate_limited');

const failed = checks.filter((c) => !c).length;
console.log(failed ? `\n${failed} check(s) failed` : '\ncontact-test passed');
process.exit(failed ? 1 : 0);
