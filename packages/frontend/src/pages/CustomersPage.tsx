import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '@/lib/api';
import type { Customer } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { NewCustomerForm } from '@/components/NewCustomerForm';

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'loaded'; customers: Customer[] };

export function CustomersPage() {
  const api = useApi();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [dialogOpen, setDialogOpen] = useState(false);

  const load = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      const { customers } = await api.listCustomers();
      setState({ kind: 'loaded', customers });
    } catch (error) {
      setState({ kind: 'error', message: errorMessage(error) });
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle>Customers</CardTitle>
        <Button data-testid="customers-new-button" onClick={() => setDialogOpen(true)}>
          New customer
        </Button>
      </CardHeader>
      <CardContent>
        {state.kind === 'loading' && <p>Loading...</p>}
        {state.kind === 'error' && (
          <p className="text-destructive" data-testid="customers-error">
            {state.message}
          </p>
        )}
        {state.kind === 'loaded' && state.customers.length === 0 && (
          <p data-testid="customers-empty">No customers yet.</p>
        )}
        {state.kind === 'loaded' && state.customers.length > 0 && (
          <Table data-testid="customers-table">
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Phone</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {state.customers.map((c) => (
                <TableRow key={c.customer_id} data-testid={`customers-table-row-${c.customer_id}`}>
                  <TableCell>
                    <Link
                      to={`/customers/${c.customer_id}`}
                      className="font-medium text-primary hover:underline"
                      data-testid={`customers-table-link-${c.customer_id}`}
                    >
                      {c.first_name} {c.last_name}
                    </Link>
                  </TableCell>
                  <TableCell>{c.email}</TableCell>
                  <TableCell>{c.phone_number}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
      <NewCustomerForm open={dialogOpen} onOpenChange={setDialogOpen} />
    </Card>
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
