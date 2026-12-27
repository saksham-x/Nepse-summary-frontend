import { useEffect, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useSearchParams } from 'react-router';
import { Button, Field, FormError, Input, Notice, PasswordInput } from '@/components/ui/Form';
import { Skeleton } from '@/components/ui/Spinner';
import { useLogin, useMe } from '@/features/auth/api';
import { AuthShell, SignedIn } from '@/features/auth/AuthShell';
import { clearSessionEnd, safeNext, type SessionEnd } from '@/features/auth/session';
import { useT } from '@/features/i18n/i18n';

export function LoginPage() {
  const { t } = useT();
  const qc = useQueryClient();
  const me = useMe();
  const login = useLogin();
  const [params] = useSearchParams();
  const ended = (useLocation().state as { ended?: SessionEnd } | null)?.ended;
  const next = safeNext(params.get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => clearSessionEnd(qc), [qc]);

  if (me.data) return <SignedIn user={me.data} next={next} />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate({ email, password });
  };
  return (
    <AuthShell
      title={t('auth.loginTitle')}
      footer={<>{t('auth.noAccount')} <Link to={`/register${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`} className="text-accent underline">{t('nav.signUp')}</Link></>}
    >
      {me.isPending ? (
        <Skeleton className="h-44" />
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {ended && login.isIdle && (
            <Notice tone={ended === 'expired' ? 'warning' : 'good'}>{t(ended === 'expired' ? 'auth.sessionExpired' : 'auth.loggedOut')}</Notice>
          )}
          <Field label={t('auth.email')}>
            <Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </Field>
          <Field label={t('auth.password')}>
            <PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required showLabel={t('auth.showPassword')} hideLabel={t('auth.hidePassword')} />
          </Field>
          <FormError error={login.error} />
          <Button type="submit" className="w-full py-2" busy={login.isPending}>{t('auth.submitLogin')}</Button>
        </form>
      )}
    </AuthShell>
  );
}
