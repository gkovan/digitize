import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider } from 'react-oidc-context';
import type { AuthProviderProps } from 'react-oidc-context';
import { WebStorageStateStore } from 'oidc-client-ts';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { ConfigContext, loadConfig, type AppConfig } from './lib/config';
import './index.css';

function StartupError({ message }: { message: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <p className="max-w-xl text-center text-base" data-testid="startup-error">
        The app could not start: {message}
      </p>
    </div>
  );
}

function oidcSettings(config: AppConfig): AuthProviderProps {
  const origin = window.location.origin;
  return {
    authority: `https://cognito-idp.${config.region}.amazonaws.com/${config.userPoolId}`,
    client_id: config.clientId,
    redirect_uri: `${origin}/`,
    post_logout_redirect_uri: `${origin}/`,
    response_type: 'code',
    scope: 'openid email profile',
    automaticSilentRenew: false,
    userStore: new WebStorageStateStore({ store: window.sessionStorage }),
    stateStore: new WebStorageStateStore({ store: window.sessionStorage }),
    // After the sign-in callback, strip code/state from the URL.
    onSigninCallback: () => {
      window.history.replaceState({}, document.title, window.location.pathname);
    },
  };
}

async function bootstrap(): Promise<void> {
  const root = createRoot(document.getElementById('root')!);
  let config: AppConfig;
  try {
    config = await loadConfig();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    root.render(
      <StrictMode>
        <StartupError message={message} />
      </StrictMode>,
    );
    return;
  }

  root.render(
    <StrictMode>
      <ConfigContext.Provider value={config}>
        <AuthProvider {...oidcSettings(config)}>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </AuthProvider>
      </ConfigContext.Provider>
    </StrictMode>,
  );
}

void bootstrap();
