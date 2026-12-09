import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { getStore } from '@netlify/blobs';

const deriveKey = promisify(scrypt);
const cookieName = '__Host-navdex-session';
const lifetime = 7 * 24 * 60 * 60;
const hashToken = token => createHash('sha256').update(token).digest('hex');
const sessionCookie = (token, seconds) =>
  `${cookieName}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${seconds}`;

function reply(body, status = 200, cookie) {
  const headers = { 'Cache-Control': 'no-store' };
  if (cookie) headers['Set-Cookie'] = cookie;
  return Response.json(body, { status, headers });
}

export default async function account(request) {
  const store = getStore({ name: 'navdex-accounts-v1', consistency: 'strong' });
  const token = (request.headers.get('cookie') || '').match(/(?:^|;\s*)__Host-navdex-session=([a-f0-9]{64})(?:;|$)/)?.[1];
  const sessionKey = token && 'sessions/' + hashToken(token);
  if (request.method === 'GET') {
    const session = sessionKey && await store.get(sessionKey, { type: 'json' });
    if (session && session.expires > Date.now()) return reply({ username: session.username });
    return reply({ username: null }, 200, token ? sessionCookie('', 0) : undefined);
  }

  if (request.method !== 'POST') return reply({ error: 'Method unavailable.' }, 405);
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    return reply({ error: 'Request origin rejected.' }, 403);
  }
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return reply({ error: 'Expected JSON.' }, 415);
  }
  const input = await request.json().catch(() => null);
  if (input?.action === 'logout') {
    if (sessionKey) await store.delete(sessionKey);
    return reply({ username: null }, 200, sessionCookie('', 0));
  }
  if (!['signup', 'login'].includes(input?.action)) return reply({ error: 'Unknown account action.' }, 400);
  const username = typeof input.username === 'string' ? input.username.trim().toLowerCase() : '';
  const password = input.password;
  if (!/^[a-z0-9_]{3,24}$/.test(username) || typeof password !== 'string' || password.length < 1 || password.length > 128) {
    return reply({ error: 'Use a 3–24 character username with letters, numbers or underscores, and a password up to 128 characters.' }, 400);
  }
  const userKey = 'users/' + username;
  const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
  if (input.action === 'signup') {
    if (password.length < 12) return reply({ error: 'Choose a password of at least 12 characters.' }, 400);
    const salt = randomBytes(16).toString('hex');
    const digest = await deriveKey(password, salt, 64, options);
    const result = await store.setJSON(userKey, { salt, hash: digest.toString('hex') }, { onlyIfNew: true });
    if (!result.modified) return reply({ error: 'That username is already taken.' }, 409);
  } else {
    const user = await store.get(userKey, { type: 'json' });
    const digest = await deriveKey(password, user?.salt ?? 'missing-account', 64, options);
    if (!user || !timingSafeEqual(digest, Buffer.from(user.hash, 'hex'))) {
      return reply({ error: 'Incorrect username or password.' }, 401);
    }
  }
  const fresh = randomBytes(32).toString('hex');
  await store.setJSON('sessions/' + hashToken(fresh), { username, expires: Date.now() + lifetime * 1000 });
  if (sessionKey) await store.delete(sessionKey);
  return reply({ username }, 200, sessionCookie(fresh, lifetime));
}

export const config = {
  path: '/api/account',
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
