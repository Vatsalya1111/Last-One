import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '../../store/authStore';
import { ApiError, NetworkError, api, checkHealth } from '../api';

const answer = (status: number, body: string, type = 'text/html') => vi.stubGlobal('fetch', async () => new Response(body, { status, headers: { 'content-type': type } }));

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

/** What hosts answer under /api when our backend isn't there. */
const HOSTS: [string, number, string, string][] = [
  ['Vercel, static site, POST', 405, '', 'text/html'],
  ['Vercel, static site, GET', 200, '<!doctype html><html></html>', 'text/html'],
  ['Vercel, no such page', 404, 'The page could not be found', 'text/plain'],
  ['Vercel, crashed function', 500, 'A server error has occurred', 'text/plain'],
  ['JSON from something else', 404, '{"error":{"code":"404"}}', 'application/json'],
  ['our backend without a database', 503, '{"detail":"No database configured"}', 'application/json'],
];

describe.each(HOSTS)('without a server: %s', (_, status, body, type) => {
  it('still lets people play as a guest, sign up and log in, saving in the browser', async () => {
    answer(status, body, type);
    expect(await checkHealth()).toBe(false);
    await useAuth.getState().guest();
    expect(useAuth.getState().user).toMatchObject({ isGuest: true, mode: 'offline' });
    await useAuth.getState().register('judge_one', 'judge@example.test', 'test-only-phrase');
    expect(useAuth.getState().user).toMatchObject({ username: 'judge_one', mode: 'offline' });
    await useAuth.getState().login('judge_one', 'test-only-phrase', true);
    expect(useAuth.getState().user).toMatchObject({ username: 'judge_one', mode: 'offline' });
  });
});

it('passes on real refusals from our backend', async () => {
  answer(409, '{"detail":"Username or email already registered"}', 'application/json');
  const error = await api('/api/auth/register', { method: 'POST', body: {} }).catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).not.toBeInstanceOf(NetworkError);
  expect((error as Error).message).toBe('Username or email already registered');
});
