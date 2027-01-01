import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth, type AuthContextProps } from 'react-oidc-context';
import { isLeaving } from '@/lib/session';

/** True while it is not yet known which page the visitor should see. */
export function isAuthPending(auth: AuthContextProps): boolean {
  return (
    isLeaving() ||
    auth.isLoading ||
    Boolean(auth.activeNavigator) ||
    // A stored user that had expired at page load is about to be signed out.
    (!auth.isAuthenticated && auth.user?.expired === true)
  );
}

export function AuthWaiting() {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <p data-testid="auth-waiting">Please wait...</p>
    </div>
  );
}

/** Gates protected pages: signed-out visitors go to the home page. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const auth = useAuth();

  if (isAuthPending(auth)) return <AuthWaiting />;
  if (!auth.isAuthenticated) return <Navigate to="/" replace />;
  return <>{children}</>;
}
