import type { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api-client';
import type { CurrentUser } from '@/types/portfolio';

export const ME_KEY = ['auth', 'me'] as const;
const END_KEY = ['auth', 'ended'] as const;
const PRIVATE_KEYS: unknown[] = ['member', 'platform'];
const CHANNEL = 'mero-investment:session';

export type SessionEnd = 'logout' | 'expired';
type SessionEvent = 'signed-in' | 'signed-out';

export function safeNext(next: string | null, origin = window.location.origin): string {
  if (!next?.startsWith('/')) return '/app';
  try {
    const url = new URL(next, origin);
    return url.origin === origin ? url.pathname + url.search + url.hash : '/app';
  } catch {
    return '/app';
  }
}

export const sessionEnd = (qc: QueryClient) => qc.getQueryData<SessionEnd>(END_KEY);
export const clearSessionEnd = (qc: QueryClient) => qc.removeQueries({ queryKey: END_KEY });

const clearPrivateData = (qc: QueryClient) => qc.removeQueries({ predicate: (q) => PRIVATE_KEYS.includes(q.queryKey[0]) });

export async function loadSession(qc: QueryClient, fetchUser: () => Promise<CurrentUser | null>): Promise<CurrentUser | null> {
  const user = await fetchUser();
  const previous = qc.getQueryData<CurrentUser | null>(ME_KEY);
  if (previous && previous.id !== user?.id) {
    clearPrivateData(qc);
    if (!user) qc.setQueryData<SessionEnd>(END_KEY, 'expired');
  }
  return user;
}

export async function startSession(qc: QueryClient, user: CurrentUser): Promise<void> {
  await qc.cancelQueries({ queryKey: ME_KEY });
  clearPrivateData(qc);
  clearSessionEnd(qc);
  qc.setQueryData(ME_KEY, user);
}

export async function endSession(qc: QueryClient): Promise<void> {
  await qc.cancelQueries({ queryKey: ME_KEY });
  clearPrivateData(qc);
  qc.setQueryData<SessionEnd>(END_KEY, 'logout');
  qc.setQueryData(ME_KEY, null);
}

export function recheckSessionOnError(error: unknown, qc: QueryClient): void {
  if (!(error instanceof ApiError) || !qc.getQueryData(ME_KEY)) return;
  if (error.code !== 'UNAUTHENTICATED' && error.code !== 'ADMIN_SESSION_REQUIRED') return;
  void qc.invalidateQueries({ queryKey: ME_KEY }, { cancelRefetch: false });
}

let channel: BroadcastChannel | undefined;
function getChannel(): BroadcastChannel | undefined {
  if (typeof BroadcastChannel === 'undefined') return undefined;
  return (channel ??= new BroadcastChannel(CHANNEL));
}

export const announceSession = (event: SessionEvent) => getChannel()?.postMessage(event);

export function listenForSessions(qc: QueryClient): () => void {
  const tabs = getChannel();
  const onMessage = (e: MessageEvent<SessionEvent>) => {
    if (e.data === 'signed-out') void endSession(qc);
    if (e.data === 'signed-in') void qc.invalidateQueries({ queryKey: ME_KEY });
  };
  tabs?.addEventListener('message', onMessage);
  return () => tabs?.removeEventListener('message', onMessage);
}
