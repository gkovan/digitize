import { StrictMode, type ReactNode } from 'react';
import { fireEvent, render, renderHook, screen, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { AuthContextProps } from 'react-oidc-context';
import App from '@/App';
import { useApi } from '@/lib/api';
import { ConfigContext, type AppConfig } from '@/lib/config';
import { resetSessionForTests } from '@/lib/session';

const mocks = vi.hoisted(() => ({ useAuth: vi.fn() }));
vi.mock('react-oidc-context', () => ({ useAuth: mocks.useAuth }));
vi.mock('@/pages/CustomersPage', () => ({
  CustomersPage: () => <p>customer list</p>,
}));

const config: AppConfig = {
  region: 'us-east-1',
  userPoolId: 'us-east-1_example',
  clientId: 'client-id',
  cognitoDomain: 'https://auth.example.com',
  apiUrl: 'https://api.example.com',
};
const logoutUrl =
  'https://auth.example.com/logout?client_id=client-id&logout_uri=https%3A%2F%2Fapp.example.com%2F';
const expiredKey = 'digitize.sign-in-expired';

const validUser = { access_token: 'token', expired: false, profile: { email: 'p@example.com' } };
const expiredUser = { ...validUser, expired: true };

const assign = vi.fn();
const removeUser = vi.fn(() => Promise.resolve());
const signinRedirect = vi.fn(() => Promise.resolve());

function setAuth(state: Record<string, unknown> = {}) {
  const auth = {
    isLoading: false,
    isAuthenticated: false,
    removeUser,
    signinRedirect,
    ...state,
  } as unknown as AuthContextProps;
  mocks.useAuth.mockReturnValue(auth);
}

const signedIn = { isAuthenticated: true, user: validUser };

function Providers({ children }: { children: ReactNode }) {
  return <ConfigContext.Provider value={config}>{children}</ConfigContext.Provider>;
}

function renderApp(path = '/') {
  return render(
    <StrictMode>
      <Providers>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </Providers>
    </StrictMode>,
  );
}

function apiClient() {
  return renderHook(() => useApi(), { wrapper: Providers }).result.current;
}

beforeEach(() => {
  vi.clearAllMocks();
  resetSessionForTests();
  sessionStorage.clear();
  vi.stubGlobal('location', { origin: 'https://app.example.com', assign, replace: vi.fn() });
  setAuth();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('home page', () => {
  it('FR1.1, FR1.2: shows the service name at / without redirecting', () => {
    renderApp();
    expect(screen.getByRole('heading', { name: 'digitize systems' })).toBeInTheDocument();
    expect(signinRedirect).not.toHaveBeenCalled();
    expect(screen.queryByTestId('home-expired-message')).not.toBeInTheDocument();
  });

  it('FR1.3: shows a media graphic with a text alternative', () => {
    renderApp();
    const graphic = screen.getByRole('img', { name: /VHS.*MiniDV.*DVDs.*CDs.*digital files/ });
    expect(graphic).toBeInTheDocument();
  });

  it('FR2.1, NFR3: Login is a button that opens the hosted sign-in', () => {
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'Login' }));
    expect(signinRedirect).toHaveBeenCalledTimes(1);
  });

  it('FR2.2, FR2.3: a signed-in provider sees the customer list at /', () => {
    setAuth(signedIn);
    renderApp();
    expect(screen.getByText('customer list')).toBeInTheDocument();
  });

  it('FR2.4: a signed-out visitor on a protected page gets the home page', () => {
    renderApp('/customers/abc');
    expect(screen.getByTestId('home-login-button')).toBeInTheDocument();
  });

  it('FR2.6: shows a sign-in error with Try again', () => {
    setAuth({ error: new Error('access_denied') });
    renderApp();
    expect(screen.getByTestId('home-auth-error')).toHaveTextContent('access_denied');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(signinRedirect).toHaveBeenCalledTimes(1);
  });
});

describe('leaving the app', () => {
  it('FR2.5: sign out goes to the hosted logout without the expiry flag', async () => {
    setAuth(signedIn);
    renderApp();
    fireEvent.click(screen.getByTestId('header-sign-out-button'));
    await waitFor(() => expect(assign).toHaveBeenCalledWith(logoutUrl));
    expect(removeUser).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(expiredKey)).toBeNull();
  });

  it('FR3.1, FR3.2: an expired token expires the session before any request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const user = { ...validUser };
    setAuth({ isAuthenticated: true, user });
    const api = apiClient();
    user.expired = true; // expires after the client was created

    await expect(api.listCustomers()).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).not.toHaveBeenCalled();
    await waitFor(() => expect(assign).toHaveBeenCalledWith(logoutUrl));
    expect(removeUser).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(expiredKey)).toBe('1');
  });

  it('FR3.1: 401 replies expire the session once', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('{}', { status: 401 }))),
    );
    setAuth(signedIn);
    const api = apiClient();

    await Promise.allSettled([api.listCustomers(), api.listCustomers()]);
    await waitFor(() => expect(assign).toHaveBeenCalledWith(logoutUrl));
    expect(removeUser).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(expiredKey)).toBe('1');
  });

  it('FR3.1, NFR2: loading with an expired stored user leaves and keeps the message', async () => {
    setAuth({ user: expiredUser });
    renderApp('/requests/abc');
    await waitFor(() => expect(assign).toHaveBeenCalledWith(logoutUrl));
    expect(removeUser).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('auth-waiting')).toBeInTheDocument();
    expect(sessionStorage.getItem(expiredKey)).toBe('1');
  });

  it('FR3.3: the home page shows the expiry message once', () => {
    sessionStorage.setItem(expiredKey, '1');
    renderApp();
    expect(screen.getByTestId('home-expired-message')).toHaveTextContent(
      'Your sign-in expired. Your last action was not saved.',
    );
    cleanup();
    renderApp();
    expect(screen.queryByTestId('home-expired-message')).not.toBeInTheDocument();
  });
});
