import { afterAll, beforeAll, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getStore, setEnvironmentContext } from '@netlify/blobs';
import { BlobsServer } from '@netlify/blobs/server';
import account from '../netlify/functions/account.mjs';

const origin = 'https://navdex.example';
let server, directory;
beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'navdex-account-test-'));
  server = new BlobsServer({ directory, token: 'test-token' });
  const { port } = await server.start();
  setEnvironmentContext({ siteID: 'test', token: 'test-token', apiURL: 'http://localhost:' + port });
});
afterAll(async () => {
  await server.stop();
  await rm(directory, { recursive: true });
});

function send(action, password, cookie = '', from = origin) {
  return account(new Request(origin + '/api/account', {
    method: action ? 'POST' : 'GET',
    headers: { origin: from, 'content-type': 'application/json', cookie },
    body: action ? JSON.stringify({ action, username: 'Example_User', password }) : undefined,
  }));
}

it('verifies stored credentials, prevents overwrite, restores and revokes sessions', async () => {
  const password = 'example long password';
  expect((await send('signup', 'short')).status).toBe(400);
  const signup = await send('signup', password);
  expect(await signup.json()).toEqual({ username: 'example_user' });
  const record = await getStore('navdex-accounts-v1').get('users/example_user', { type: 'json' });
  expect(record.hash).toMatch(/^[0-9a-f]{128}$/);
  expect(record.salt).toMatch(/^[0-9a-f]{32}$/);
  expect(JSON.stringify(record)).not.toContain(password);
  expect((await send('signup', 'some other password')).status).toBe(409);
  expect((await send('login', 'incorrect password')).status).toBe(401);
  const login = await send('login', password);
  expect(login.status).toBe(200);
  const header = login.headers.get('set-cookie');
  expect(header).toContain('HttpOnly; Secure');
  const cookie = header.split(';')[0];
  expect(await (await send(null, null, cookie)).json()).toEqual({ username: 'example_user' });
  expect((await send('logout', null, cookie, 'https://other.example')).status).toBe(403);
  expect((await send('logout', null, cookie)).status).toBe(200);
  expect(await (await send(null, null, cookie)).json()).toEqual({ username: null });
});
