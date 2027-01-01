import { useEffect, useRef } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from 'react-oidc-context';
import { Layout } from './components/Layout';
import { AuthWaiting, isAuthPending, RequireAuth } from './components/RequireAuth';
import { useConfig } from './lib/config';
import { expireSession } from './lib/session';
import { HomePage } from './pages/HomePage';
import { CustomersPage } from './pages/CustomersPage';
import { CustomerDetailPage } from './pages/CustomerDetailPage';
import { RequestDetailPage } from './pages/RequestDetailPage';

/** `/` is the customer list when signed in and the home page when signed out. */
function RootPage() {
  const auth = useAuth();

  if (isAuthPending(auth)) return <AuthWaiting />;
  if (!auth.isAuthenticated) return <HomePage />;
  return (
    <Layout>
      <CustomersPage />
    </Layout>
  );
}

/** Signs out a stored user that had already expired when the page loaded. */
function useExpireOnLoad() {
  const { isLoading, user, removeUser } = useAuth();
  const config = useConfig();
  const checked = useRef(false);

  useEffect(() => {
    if (isLoading || checked.current) return;
    checked.current = true;
    if (user?.expired) expireSession(removeUser, config);
  }, [isLoading, user, removeUser, config]);
}

export default function App() {
  useExpireOnLoad();

  return (
    <Routes>
      <Route path="/" element={<RootPage />} />
      <Route
        path="/customers/:customerId"
        element={
          <RequireAuth>
            <Layout>
              <CustomerDetailPage />
            </Layout>
          </RequireAuth>
        }
      />
      <Route
        path="/requests/:requestId"
        element={
          <RequireAuth>
            <Layout>
              <RequestDetailPage />
            </Layout>
          </RequireAuth>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
