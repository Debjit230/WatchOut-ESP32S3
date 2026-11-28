import { useState } from 'react';
import { Check, Copy, KeyRound, ShieldAlert } from 'lucide-react';
import { Button } from './Button';
import { Modal } from './Modal';

export interface PasswordRevealModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  accountEmail?: string;
  temporaryPassword: string | null;
}

/**
 * One-time temporary password reveal modal with copy action and security warning.
 */
export function PasswordRevealModal({
  open,
  onClose,
  title = 'Temporary Password',
  accountEmail,
  temporaryPassword,
}: PasswordRevealModalProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={title} className="max-w-md">
      <div className="space-y-4">
        {accountEmail && (
          <p className="text-xs text-muted">
            Account: <strong className="text-text">{accountEmail}</strong>
          </p>
        )}

        <div className="flex items-center justify-between gap-3 rounded-xl border border-primary/40 bg-panel-light/80 px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <KeyRound className="h-4 w-4 shrink-0 text-primary" />
            <code className="truncate text-base font-bold tracking-wider text-primary">
              {temporaryPassword ?? ''}
            </code>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleCopy}
            leftIcon={
              copied ? (
                <Check className="h-3.5 w-3.5 text-success" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )
            }
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Share this securely. It will not be shown again.</span>
        </div>

        <div className="flex justify-end">
          <Button variant="primary" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Modal>
  );
}
