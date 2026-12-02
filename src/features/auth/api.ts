import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usePreferences } from '@/features/preferences/preferences-context';
import { useT } from '@/features/i18n/i18n';
import { apiData, apiSend } from '@/lib/api-client';
import type { CurrentUser } from '@/types/portfolio';

export const ME_KEY = ['auth', 'me'] as const;

export function useMe() {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: ({ signal }) => apiData<CurrentUser | null>('/auth/session', { signal }),
    staleTime: 60_000,
  });
}

function useSetMe() {
  const qc = useQueryClient();
  return (user: CurrentUser | null) => {
    qc.removeQueries({ predicate: (q) => q.queryKey[0] === 'member' || q.queryKey[0] === 'platform' });
    qc.setQueryData(ME_KEY, user);
  };
}

export function useLogin() {
  const setMe = useSetMe();
  return useMutation({
    mutationFn: (body: { email: string; password: string }) => apiSend<CurrentUser>('POST', '/auth/login', body),
    onSuccess: setMe,
  });
}

export type RegisterResult =
  | { pending: true; user: Pick<CurrentUser, 'id' | 'name' | 'email' | 'phone' | 'status'> }
  | { pending: false; user: CurrentUser };

export function useRegister() {
  const setMe = useSetMe();
  return useMutation({
    mutationFn: (body: { name: string; email: string; phone: string; password: string }) => apiSend<RegisterResult>('POST', '/auth/register', body),
    onSuccess: (result) => {
      if (!result.pending) setMe(result.user);
    },
  });
}

export function useLogout() {
  const setMe = useSetMe();
  return useMutation({ mutationFn: () => apiSend('POST', '/auth/logout'), onSuccess: () => setMe(null) });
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
