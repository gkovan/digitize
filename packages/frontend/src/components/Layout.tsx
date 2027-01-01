import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from 'react-oidc-context';
import { useConfig } from '@/lib/config';
import { signOut } from '@/lib/session';
import { Button } from './ui/button';

/** Header bar over a centered content column, shown on every signed-in screen. */
export function Layout({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const config = useConfig();
  const email = auth.user?.profile?.email ?? '';

  return (
    <div className="min-h-screen">
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-lg font-semibold" data-testid="header-home-link">
            Digitize
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-muted-foreground" data-testid="header-user-email">
              {email}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => signOut(auth.removeUser, config)}
              data-testid="header-sign-out-button"
            >
              Sign out
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}
