import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApi } from '@/lib/api';
import type { Customer, Item, MediaFormFactor, ServiceRequest } from '@/lib/types';
import { MEDIA_FORM_FACTORS } from '@/lib/types';
import { formatUtc } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/StatusBadge';
import { ItemUpload } from '@/components/ItemUpload';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface Loaded {
  request: ServiceRequest;
  customer?: Customer;
  items: Item[];
}

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | ({ kind: 'loaded' } & Loaded);

export function RequestDetailPage() {
  const { requestId } = useParams<{ requestId: string }>();
  const api = useApi();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [factor, setFactor] = useState<MediaFormFactor | ''>('');

  const load = useCallback(async () => {
    if (!requestId) return;
    try {
      const data = await api.getRequest(requestId);
      setState({ kind: 'loaded', ...data });
    } catch (error) {
      setState({ kind: 'error', message: msg(error) });
    }
  }, [api, requestId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addItem() {
    if (!requestId || factor === '') return;
    setBusy(true);
    setNotice(null);
    setActionError(null);
    try {
      await api.addItem(requestId, factor);
      setFactor('');
      await load();
    } catch (error) {
      setActionError(msg(error));
    } finally {
      setBusy(false);
    }
  }

  async function sendLinks() {
    if (!requestId) return;
    setBusy(true);
    setNotice(null);
    setActionError(null);
    try {
      const result = await api.sendLinks(requestId);
      setNotice(
        `Sent ${result.links_sent} download link(s). They work until ${formatUtc(result.expires_at)}.`,
      );
      await load();
    } catch (error) {
      setActionError(msg(error));
    } finally {
      setBusy(false);
    }
  }

  if (state.kind === 'loading') {
    return <p>Loading...</p>;
  }
  if (state.kind === 'error') {
    return (
      <p className="text-destructive" data-testid="request-error">
        {state.message}
      </p>
    );
  }

  const { request, customer, items } = state;

  return (
    <div className="flex flex-col gap-4">
      {customer && (
        <Link
          to={`/customers/${customer.customer_id}`}
          className="text-sm text-primary hover:underline"
          data-testid="request-customer-link"
        >
          ← {customer.first_name} {customer.last_name}
        </Link>
      )}
      <Card>
        <CardHeader className="flex-row items-start justify-between space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2">
              Service request
              <StatusBadge status={request.status} testId="request-status" />
            </CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              Received {formatUtc(request.date)}
            </p>
          </div>
          <Button onClick={sendLinks} disabled={busy} data-testid="request-send-links-button">
            Send download links
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {notice && (
            <p className="text-sm text-success" data-testid="request-notice">
              {notice}
            </p>
          )}
          {actionError && (
            <p className="text-sm text-destructive" data-testid="request-error">
              {actionError}
            </p>
          )}

          <Table data-testid="request-items-table">
            <TableHeader>
              <TableRow>
                <TableHead>Form factor</TableHead>
                <TableHead>File</TableHead>
                <TableHead>Downloaded</TableHead>
                <TableHead>Downloaded at</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5}>No items yet.</TableCell>
                </TableRow>
              ) : (
                items.map((item) => (
                  <TableRow
                    key={item.item_id}
                    data-testid={`request-items-row-${item.item_id}`}
                  >
                    <TableCell>{item.media_form_factor}</TableCell>
                    <TableCell data-testid={`item-file-name-${item.item_id}`}>
                      {item.file_name ?? 'No file yet'}
                    </TableCell>
                    <TableCell data-testid={`item-downloaded-${item.item_id}`}>
                      {item.downloaded_by_customer ? 'Yes' : 'No'}
                    </TableCell>
                    <TableCell data-testid={`item-downloaded-time-${item.item_id}`}>
                      {formatUtc(item.time_downloaded_by_customer)}
                    </TableCell>
                    <TableCell className="text-right">
                      <ItemUpload item={item} onUploaded={load} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          <div className="flex items-center gap-2">
            <Select
              value={factor || undefined}
              onValueChange={(value) => setFactor(value as MediaFormFactor)}
            >
              <SelectTrigger className="w-56" data-testid="request-add-item-select">
                <SelectValue placeholder="Media form factor" />
              </SelectTrigger>
              <SelectContent>
                {MEDIA_FORM_FACTORS.map((f) => (
                  <SelectItem key={f} value={f} data-testid={`request-add-item-option-${f}`}>
                    {f}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              onClick={addItem}
              disabled={busy || factor === ''}
              data-testid="request-add-item-button"
            >
              Add item
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function msg(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
