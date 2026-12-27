import { useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Form';
import { useT } from '@/features/i18n/i18n';
import type { CurrentUser } from '@/types/portfolio';
import { AdminSignInDialog } from './components';

export function AuthShell({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  const { t } = useT();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-surface-0 px-4 py-10">
      <div className="w-full max-w-sm">
        <Link to="/" className="mx-auto mb-6 flex w-fit items-center gap-2.5 text-lg font-semibold text-ink-1">
          <img src="/favicon.svg" alt="" className="size-8" /> Mero Investment
        </Link>
        <Card className="p-6">
          <h1 className="text-lg font-semibold text-ink-1">{title}</h1>
          <div className="mt-5">{children}</div>
        </Card>
        {footer && <p className="mt-5 text-center text-sm text-ink-2">{footer}</p>}
        <p className="mt-3 text-center text-xs">
          <Link to="/" className="text-ink-3 underline hover:text-ink-1">{t('auth.publicSite')}</Link>
        </p>
      </div>
    </main>
  );
}

export function SignedIn({ user, next }: { user: CurrentUser; next: string }) {
  const { t } = useT();
  const navigate = useNavigate();
  const [adminOpen, setAdminOpen] = useState(false);
  if (!user.isPlatformAdmin) return <Navigate to={next} replace />;
  return (
    <AuthShell title={t('home.title', { name: user.name })}>
      <div className="space-y-3">
        <Button className="w-full" onClick={() => navigate(next)}>{t('nav.myPortfolios')}</Button>
        <Button className="w-full" variant="secondary" onClick={() => (user.adminSessionActive ? navigate('/platform-admin') : setAdminOpen(true))}>
          {t('nav.signInAsAdmin')}
        </Button>
      </div>
      <AdminSignInDialog open={adminOpen} onClose={() => setAdminOpen(false)} />
    </AuthShell>
  );
}
