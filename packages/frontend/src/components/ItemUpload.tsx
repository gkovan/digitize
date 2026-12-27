import { useRef, useState, type ChangeEvent } from 'react';
import { ApiError, useApi } from '@/lib/api';
import type { Item } from '@/lib/types';
import { putFileWithProgress } from '@/lib/upload';
import { Button } from '@/components/ui/button';

interface Props {
  item: Item;
  onUploaded: () => void;
}

type State =
  | { kind: 'idle' }
  | { kind: 'uploading'; percent: number }
  | { kind: 'error'; message: string };

/** The per-item upload control: a hidden file input and a visible button. */
export function ItemUpload({ item, onUploaded }: Props) {
  const api = useApi();
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ kind: 'idle' });

  const hasFile = Boolean(item.s3_key);
  const uploading = state.kind === 'uploading';

  function pick() {
    inputRef.current?.click();
  }

  async function onChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const fileName = file.name;
    setState({ kind: 'uploading', percent: 0 });
    try {
      const { upload_url } = await api.getUploadUrl(item.item_id, fileName);
      await putFileWithProgress(upload_url, file, (percent) =>
        setState({ kind: 'uploading', percent }),
      );
      await api.completeUpload(item.item_id, fileName);
      setState({ kind: 'idle' });
      onUploaded();
    } catch (error) {
      setState({ kind: 'error', message: uploadError(error) });
    } finally {
      // Reset the input so the same file can be picked again.
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  let label: string;
  if (uploading) {
    label = `Uploading ${state.kind === 'uploading' ? state.percent : 0}%`;
  } else {
    label = hasFile ? 'Replace file' : 'Upload file';
  }

  return (
    <div className="flex flex-col items-end gap-1" data-testid={`item-upload-${item.item_id}`}>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        onChange={onChange}
        data-testid={`item-upload-input-${item.item_id}`}
      />
      <Button
        variant="outline"
        size="sm"
        onClick={pick}
        disabled={uploading}
        data-testid={`item-upload-button-${item.item_id}`}
      >
        {label}
      </Button>
      {state.kind === 'error' && (
        <span
          className="text-xs text-destructive"
          data-testid={`item-upload-error-${item.item_id}`}
        >
          {state.message}
        </span>
      )}
    </div>
  );
}

function uploadError(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Upload failed';
}
