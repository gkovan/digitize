import { useEffect, type ReactNode } from 'react';
import { useAuth } from 'react-oidc-context';
import { Button } from './ui/button';

/** Gates every route: redirects to Cognito hosted sign-in when not signed in. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const auth = useAuth();

  useEffect(() => {
    if (
      !auth.isLoading &&
      !auth.isAuthenticated &&
      !auth.error &&
      !auth.activeNavigator
    ) {
      void auth.signinRedirect();
    }
  }, [auth]);

  if (auth.error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6">
        <p className="text-center" data-testid="auth-error">
          Sign-in failed: {auth.error.message}
        </p>
        <Button data-testid="auth-retry-button" onClick={() => void auth.signinRedirect()}>
          Try again
        </Button>
      </div>
    );
  }

  if (!auth.isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <p data-testid="auth-redirecting">Redirecting to sign-in...</p>
      </div>
    );
  }

  return <>{children}</>;
}
