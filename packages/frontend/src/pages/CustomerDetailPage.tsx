import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApi } from '@/lib/api';
import type { Customer, ServiceRequest } from '@/lib/types';
import { formatUtc } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/StatusBadge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'loaded'; customer: Customer; requests: ServiceRequest[] };

export function CustomerDetailPage() {
  const { customerId } = useParams<{ customerId: string }>();
  const api = useApi();
  const navigate = useNavigate();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    if (!customerId) return;
    setState({ kind: 'loading' });
    try {
      const { customer, requests } = await api.getCustomer(customerId);
      setState({ kind: 'loaded', customer, requests });
    } catch (error) {
      setState({ kind: 'error', message: msg(error) });
    }
  }, [api, customerId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function createRequest() {
    if (!customerId) return;
    setCreating(true);
    try {
      const request = await api.createRequest(customerId);
      navigate(`/requests/${request.service_request_id}`);
    } catch (error) {
      setState({ kind: 'error', message: msg(error) });
      setCreating(false);
    }
  }

  if (state.kind === 'loading') {
    return <p>Loading...</p>;
  }
  if (state.kind === 'error') {
    return (
      <p className="text-destructive" data-testid="customer-error">
        {state.message}
      </p>
    );
  }

  const { customer, requests } = state;
  const subtitleParts = [customer.email, customer.phone_number];
  if (customer.mailing_address) subtitleParts.push(customer.mailing_address);

  return (
    <div className="flex flex-col gap-4">
      <Link
        to="/"
        className="text-sm text-primary hover:underline"
        data-testid="customer-back-link"
      >
        ← All customers
      </Link>
      <Card>
        <CardHeader className="flex-row items-start justify-between space-y-0">
          <div>
            <CardTitle data-testid="customer-name">
              {customer.first_name} {customer.last_name}
            </CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">{subtitleParts.join(' · ')}</p>
          </div>
          <Button
            onClick={createRequest}
            disabled={creating}
            data-testid="customer-new-request-button"
          >
            {creating ? 'Creating...' : 'New service request'}
          </Button>
        </CardHeader>
        <CardContent>
          {requests.length === 0 ? (
            <p data-testid="customer-requests-empty">No service requests yet.</p>
          ) : (
            <Table data-testid="customer-requests-table">
              <TableHeader>
                <TableRow>
                  <TableHead>Received</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Open</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((r) => (
                  <TableRow
                    key={r.service_request_id}
                    data-testid={`customer-requests-row-${r.service_request_id}`}
                  >
                    <TableCell>{formatUtc(r.date)}</TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        to={`/requests/${r.service_request_id}`}
                        className="text-primary hover:underline"
                        data-testid={`customer-requests-open-link-${r.service_request_id}`}
                      >
                        Open
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function msg(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
