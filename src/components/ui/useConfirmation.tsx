import { useState } from 'react';
import { ConfirmDialog, type ConfirmDialogProps } from './ConfirmDialog';

type Request = Omit<ConfirmDialogProps, 'open' | 'onClose' | 'loading' | 'error'>;

// Keep the pending decision local to its screen. Navigation discards it without running the action.
export function useConfirmation() {
  const [request, ask] = useState<Request>();
  const dismiss = () => ask(undefined);
  const confirmation = request && (
    <ConfirmDialog
      tone="danger"
      {...request}
      open
      onClose={dismiss}
      onConfirm={() => {
        dismiss();
        request.onConfirm();
      }}
    />
  );
  return { ask, confirmation };
}
