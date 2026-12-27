import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { RequireAuth } from './components/RequireAuth';
import { CustomersPage } from './pages/CustomersPage';
import { CustomerDetailPage } from './pages/CustomerDetailPage';
import { RequestDetailPage } from './pages/RequestDetailPage';

export default function App() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <RequireAuth>
            <Layout>
              <CustomersPage />
            </Layout>
          </RequireAuth>
        }
      />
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
