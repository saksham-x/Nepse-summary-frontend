import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button, Field, FormError, Input, PasswordInput } from '@/components/ui/Form';
import { useMe, useRegister } from '@/features/auth/api';
import { AuthShell, SignedIn } from '@/features/auth/AuthShell';
import { safeNext } from '@/features/auth/session';
import { useT } from '@/features/i18n/i18n';

export function RegisterPage() {
  const { t } = useT();
  const me = useMe();
  const register = useRegister();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const loginUrl = params.get('next') ? `/login?next=${encodeURIComponent(next)}` : '/login';
  const [form, setForm] = useState({ name: '', email: params.get('email') ?? '', phone: '', password: '' });

  if (me.data) return <SignedIn user={me.data} next={next} />;
  if (register.data?.pending) {
    const { name, email } = register.data.user;
    return (
      <AuthShell title={t('auth.pendingTitle', { name })} footer={<Link to={loginUrl} className="text-accent underline">{t('nav.logIn')}</Link>}>
        <p className="text-sm text-ink-2">{t('auth.pendingBody', { email })}</p>
      </AuthShell>
    );
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    register.mutate(form);
  };
  return (
    <AuthShell title={t('auth.registerTitle')} footer={<>{t('auth.haveAccount')} <Link to={loginUrl} className="text-accent underline">{t('nav.logIn')}</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={t('auth.name')}>
          <Input autoComplete="name" value={form.name} onChange={set('name')} required maxLength={120} autoFocus />
        </Field>
        <Field label={t('auth.email')}>
          <Input type="email" autoComplete="email" value={form.email} onChange={set('email')} required />
        </Field>
        <Field label={t('auth.phone')} hint={t('auth.phoneHint')}>
          <Input type="tel" autoComplete="tel" inputMode="tel" value={form.phone} onChange={set('phone')} required minLength={7} maxLength={30} pattern="\+?[0-9][0-9 \-]{5,28}" />
        </Field>
        <Field label={t('auth.password')} hint={t('auth.passwordHint')}>
          <PasswordInput autoComplete="new-password" value={form.password} onChange={set('password')} required minLength={8} showLabel={t('auth.showPassword')} hideLabel={t('auth.hidePassword')} />
        </Field>
        <FormError error={register.error} />
        <Button type="submit" className="w-full" busy={register.isPending}>{t('auth.submitRegister')}</Button>
      </form>
    </AuthShell>
  );
}
