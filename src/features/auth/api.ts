import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usePreferences } from '@/features/preferences/preferences-context';
import { useT } from '@/features/i18n/i18n';
import { apiData, apiSend } from '@/lib/api-client';
import type { CurrentUser } from '@/types/portfolio';
import { announceSession, endSession, listenForSessions, loadSession, ME_KEY, startSession } from './session';

export { ME_KEY };

export function useMe() {
  const qc = useQueryClient();
  return useQuery({
    queryKey: ME_KEY,
    queryFn: ({ signal }) => loadSession(qc, () => apiData<CurrentUser | null>('/auth/session', { signal })),
    staleTime: 60_000,
  });
}

function useStartSession() {
  const qc = useQueryClient();
  return async (user: CurrentUser) => {
    await startSession(qc, user);
    announceSession('signed-in');
  };
}

export function useLogin() {
  const start = useStartSession();
  return useMutation({
    mutationFn: (body: { email: string; password: string }) => apiSend<CurrentUser>('POST', '/auth/login', body),
    onSuccess: start,
  });
}

export type RegisterResult =
  | { pending: true; user: Pick<CurrentUser, 'id' | 'name' | 'email' | 'phone' | 'status'> }
  | { pending: false; user: CurrentUser };

export function useRegister() {
  const start = useStartSession();
  return useMutation({
    mutationFn: (body: { name: string; email: string; phone: string; password: string }) => apiSend<RegisterResult>('POST', '/auth/register', body),
    onSuccess: async (result) => {
      if (!result.pending) await start(result.user);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiSend('POST', '/auth/logout'),
    onSuccess: async () => {
      announceSession('signed-out');
      await endSession(qc);
    },
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<Pick<CurrentUser, 'name' | 'phone' | 'language' | 'theme' | 'notificationPrefs'>>) => apiSend<CurrentUser>('PATCH', '/auth/me', body),
    onSuccess: (user) => qc.setQueryData(ME_KEY, user),
  });
}

export function useChangePassword() {
  return useMutation({ mutationFn: (body: { currentPassword: string; newPassword: string }) => apiSend('POST', '/auth/me/password', body) });
}

export function useAdminSignIn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (password: string) => apiSend<CurrentUser>('POST', '/auth/admin-session', { password }),
    onSuccess: (user) => qc.setQueryData(ME_KEY, user),
  });
}

export function useAdminSignOut() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiSend<CurrentUser>('DELETE', '/auth/admin-session'),
    onSuccess: (user) => {
      qc.removeQueries({ queryKey: ['platform'] });
      qc.setQueryData(ME_KEY, user);
    },
  });
}

export function SessionSync() {
  const qc = useQueryClient();
  useEffect(() => listenForSessions(qc), [qc]);
  return null;
}

export function AccountPreferencesSync() {
  const me = useMe().data;
  const { setTheme } = usePreferences();
  const { setLang } = useT();
  const applied = useRef<number | null>(null);
  useEffect(() => {
    if (!me || applied.current === me.id) return;
    applied.current = me.id;
    setTheme(me.theme);
    setLang(me.language);
  }, [me, setTheme, setLang]);
  return null;
}
