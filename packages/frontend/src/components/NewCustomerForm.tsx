import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi, ApiError } from '@/lib/api';
import type { CustomerInput } from '@/lib/types';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const FIELDS = [
  { key: 'first_name', label: 'First name', type: 'text', required: true },
  { key: 'last_name', label: 'Last name', type: 'text', required: true },
  { key: 'email', label: 'Email', type: 'email', required: true },
  { key: 'phone_number', label: 'Phone number', type: 'tel', required: true },
  {
    key: 'mailing_address',
    label: 'Mailing address (optional)',
    type: 'text',
    required: false,
  },
] as const;

type FieldKey = (typeof FIELDS)[number]['key'];

// In the test id, only the first underscore becomes a dash.
function testIdField(key: string): string {
  return key.replace('_', '-');
}

export function NewCustomerForm({ open, onOpenChange }: Props) {
  // The form unmounts when closed, so a fresh instance resets all state.
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="new-customer-dialog">
        {open && <FormBody onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function FormBody({ onClose }: { onClose: () => void }) {
  const api = useApi();
  const navigate = useNavigate();
  const [values, setValues] = useState<Record<FieldKey, string>>({
    first_name: '',
    last_name: '',
    email: '',
    phone_number: '',
    mailing_address: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function set(key: FieldKey, value: string) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setErrorField(null);

    // Client-side checks, stopping at the first problem.
    for (const field of FIELDS) {
      const value = values[field.key].trim();
      if (field.required && value === '') {
        setError(`${field.label} is required`);
        setErrorField(field.key);
        return;
      }
    }
    const email = values.email.trim();
    if (!EMAIL_RE.test(email)) {
      setError('Email is not a valid email address');
      setErrorField('email');
      return;
    }

    const input: CustomerInput = {
      first_name: values.first_name.trim(),
      last_name: values.last_name.trim(),
      email,
      phone_number: values.phone_number.trim(),
    };
    const mailing = values.mailing_address.trim();
    if (mailing !== '') {
      input.mailing_address = mailing;
    }

    setSaving(true);
    try {
      const customer = await api.createCustomer(input);
      onClose();
      navigate(`/customers/${customer.customer_id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setErrorField(err.field ?? null);
      } else {
        setError('The customer could not be saved. Please try again.');
      }
      setSaving(false);
    }
  }

  return (
    <form noValidate onSubmit={onSubmit} data-testid="new-customer-form">
      <DialogHeader>
        <DialogTitle>New customer</DialogTitle>
        <DialogDescription>
          First name, last name, email and phone number are required.
        </DialogDescription>
      </DialogHeader>
      <div className="mt-4 flex flex-col gap-3">
        {FIELDS.map((field) => (
          <div key={field.key} className="flex flex-col gap-1.5">
            <Label htmlFor={`field-${field.key}`}>{field.label}</Label>
            <Input
              id={`field-${field.key}`}
              type={field.type}
              value={values[field.key]}
              onChange={(e) => set(field.key, e.target.value)}
              aria-invalid={errorField === field.key || undefined}
              data-testid={`new-customer-${testIdField(field.key)}-input`}
            />
          </div>
        ))}
        {error && (
          <p className="text-sm text-destructive" data-testid="new-customer-error">
            {error}
          </p>
        )}
        <Button
          type="submit"
          disabled={saving}
          className="mt-2"
          data-testid="new-customer-submit-button"
        >
          {saving ? 'Saving...' : 'Save customer'}
        </Button>
      </div>
    </form>
  );
}
