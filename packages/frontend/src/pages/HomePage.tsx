import { useEffect, useState } from 'react';
import { useAuth } from 'react-oidc-context';
import { MediaGraphic } from '@/components/MediaGraphic';
import { Button } from '@/components/ui/button';
import { clearExpiredFlag, hasExpiredFlag, startSignIn } from '@/lib/session';

/** Public home page for signed-out visitors. */
export function HomePage() {
  const auth = useAuth();
  // Read on first render and cleared afterwards, so the message shows only once.
  const [showExpired] = useState(hasExpiredFlag);
  useEffect(() => clearExpiredFlag(), []);

  function login() {
    startSignIn(() => auth.signinRedirect());
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-6 px-4 py-8 text-center">
      <h1 className="text-3xl font-semibold">digitize systems</h1>
      {showExpired && (
        <p role="alert" className="rounded-md border p-3" data-testid="home-expired-message">
          Your sign-in expired. Your last action was not saved.
        </p>
      )}
      <MediaGraphic />
      {auth.error && (
        <div role="alert" className="flex flex-col items-center gap-3">
          <p className="break-words" data-testid="home-auth-error">
            Sign-in failed: {auth.error.message}
          </p>
          <Button variant="outline" onClick={login} data-testid="home-retry-button">
            Try again
          </Button>
        </div>
      )}
      <Button size="lg" onClick={login} data-testid="home-login-button">
        Login
      </Button>
    </main>
  );
}
