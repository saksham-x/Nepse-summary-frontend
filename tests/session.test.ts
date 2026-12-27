import { describe, expect, it, vi } from 'vitest';
import { endSession, loadSession, ME_KEY, recheckSessionOnError, safeNext, sessionEnd, startSession } from '../src/features/auth/session';
import { ApiError } from '../src/lib/api-client';
import { createQueryClient } from '../src/lib/query-client';
import type { CurrentUser } from '../src/types/portfolio';

const user = (id: number) => ({ id, name: `User ${id}` }) as CurrentUser;
const HOME = ['member', 'home'];

function signedIn() {
  const qc = createQueryClient(recheckSessionOnError);
  qc.setQueryData(ME_KEY, user(1));
  qc.setQueryData(HOME, 'private');
  qc.setQueryData(['quote', 'NABIL'], 'public');
  return qc;
}

describe('safeNext', () => {
  const origin = 'http://localhost:5173';
  it('keeps paths on this site', () => {
    expect(safeNext('/app/portfolios/3?tab=x#y', origin)).toBe('/app/portfolios/3?tab=x#y');
  });
  it.each([null, '', 'app', 'https://evil.test', '//evil.test', '/\\evil.test', '/\t/evil.test'])('rejects %j', (next) => {
    expect(safeNext(next, origin)).toBe('/app');
  });
});

describe('session changes', () => {
  it('logout drops private data and keeps market data', async () => {
    const qc = signedIn();
    await endSession(qc);
    expect(qc.getQueryData(ME_KEY)).toBeNull();
    expect(qc.getQueryData(HOME)).toBeUndefined();
    expect(qc.getQueryData(['quote', 'NABIL'])).toBe('public');
    expect(sessionEnd(qc)).toBe('logout');
  });

  it('a session check already in flight cannot undo a logout', async () => {
    const qc = signedIn();
    let finish = (_: CurrentUser) => {};
    const inFlight = qc.fetchQuery({ queryKey: ME_KEY, queryFn: () => new Promise<CurrentUser>((r) => (finish = r)) }).catch(() => undefined);
    await endSession(qc);
    finish(user(1));
    await inFlight;
    expect(qc.getQueryData(ME_KEY)).toBeNull();
  });

  it('marks a lost session as expired', async () => {
    const qc = signedIn();
    await expect(loadSession(qc, async () => null)).resolves.toBeNull();
    expect(qc.getQueryData(HOME)).toBeUndefined();
    expect(sessionEnd(qc)).toBe('expired');
  });

  it('drops private data when another account signs in, and keeps it for the same one', async () => {
    const qc = signedIn();
    await loadSession(qc, async () => user(1));
    expect(qc.getQueryData(HOME)).toBe('private');
    await loadSession(qc, async () => user(2));
    expect(qc.getQueryData(HOME)).toBeUndefined();
  });

  it('login clears the previous end reason', async () => {
    const qc = signedIn();
    await endSession(qc);
    await startSession(qc, user(2));
    expect(sessionEnd(qc)).toBeUndefined();
    expect(qc.getQueryData(ME_KEY)).toMatchObject({ id: 2 });
  });
});

describe('recheckSessionOnError', () => {
  const fail = async (code: string, status: number) => {
    const qc = signedIn();
    const spy = vi.spyOn(qc, 'invalidateQueries');
    await qc.fetchQuery({ queryKey: ['member', 'x'], queryFn: () => Promise.reject(new ApiError(status, code, 'no')) }).catch(() => undefined);
    return spy.mock.calls.length;
  };
  it('rechecks after an auth failure only', async () => {
    expect(await fail('UNAUTHENTICATED', 401)).toBe(1);
    expect(await fail('ADMIN_SESSION_REQUIRED', 403)).toBe(1);
    expect(await fail('INVALID_CREDENTIALS', 401)).toBe(0);
    expect(await fail('FORBIDDEN', 403)).toBe(0);
  });
});
