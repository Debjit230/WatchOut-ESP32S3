import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/lib/cn';
import { ConfirmDialog } from './ConfirmDialog';

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  dirty?: boolean;
  className?: string;
}

/**
 * Right slide-over panel for create/edit forms with sticky footer,
 * focus management, Escape-to-close, and optional unsaved-changes guard.
 */
export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  dirty = false,
  className,
}: DrawerProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const attemptClose = useCallback(() => {
    if (dirty) {
      setConfirmDiscardOpen(true);
    } else {
      onClose();
    }
  }, [dirty, onClose]);

  useEffect(() => {
    if (!open) {
      setConfirmDiscardOpen(false);
      return;
    }

    const previouslyFocused = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (confirmDiscardOpen) {
          setConfirmDiscardOpen(false);
        } else {
          attemptClose();
        }
        return;
      }

      if (event.key === 'Tab' && panelRef.current && !confirmDiscardOpen) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [open, attemptClose, confirmDiscardOpen]);

  return (
    <>
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={reducedMotion ? undefined : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reducedMotion ? undefined : { opacity: 0 }}
              onClick={attemptClose}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
              aria-hidden="true"
            />

            <motion.aside
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-label={title}
              tabIndex={-1}
              initial={reducedMotion ? undefined : { x: '100%' }}
              animate={{ x: 0 }}
              exit={reducedMotion ? undefined : { x: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 36 }}
              className={cn(
                'glass relative z-10 flex h-full w-full max-w-lg flex-col border-l border-white/15 bg-panel/95 shadow-2xl focus:outline-none',
                className
              )}
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-4">
                <div>
                  <h2 className="text-lg font-semibold text-text">{title}</h2>
                  {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
                </div>
                <button
                  type="button"
                  onClick={attemptClose}
                  aria-label="Close drawer"
                  className="rounded-lg p-1.5 text-muted hover:bg-white/10 hover:text-text"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Scrollable body */}
              <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

              {/* Sticky footer */}
              {footer && (
                <div className="border-t border-white/10 bg-panel/90 px-6 py-4">
                  {footer}
                </div>
              )}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={confirmDiscardOpen}
        title="Discard unsaved changes?"
        message="You have unsaved form changes. Closing now will discard them."
        confirmLabel="Discard"
        danger
        onConfirm={() => {
          setConfirmDiscardOpen(false);
          onClose();
        }}
        onCancel={() => setConfirmDiscardOpen(false)}
      />
    </>
  );
}
