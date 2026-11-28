import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';

export interface ConfirmDeleteProps {
  open: boolean;
  title: string;
  description: string;
  confirmText?: string;
  cascadeSummary?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Destructive delete confirmation dialog that optionally requires typing
 * an item's code/name/ID and displays cascade deletion counts.
 */
export function ConfirmDelete({
  open,
  title,
  description,
  confirmText,
  cascadeSummary,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDeleteProps) {
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (!open) setTyped('');
  }, [open]);

  const requiresTyping = Boolean(confirmText);
  const canConfirm = !requiresTyping || typed.trim() === confirmText;

  return (
    <Modal open={open} onClose={onCancel} title={title} className="max-w-md">
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-muted">{description}</p>

        {cascadeSummary && (
          <div className="flex items-start gap-2.5 rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{cascadeSummary}</span>
          </div>
        )}

        {requiresTyping && confirmText && (
          <Input
            label={`Type "${confirmText}" to confirm`}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={confirmText}
          />
        )}

        <div className="flex justify-end gap-3 pt-1">
          <Button variant="ghost" size="sm" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant="danger"
            size="sm"
            disabled={!canConfirm}
            loading={loading}
            onClick={onConfirm}
          >
            Delete
          </Button>
        </div>
      </div>
    </Modal>
  );
}
