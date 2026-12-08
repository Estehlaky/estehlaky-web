import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import { Dialog, DialogActions } from './Dialog';
import { TextField } from './Fields';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'danger' | 'primary';
  loading?: boolean;
  /** For irreversible actions: the person must type this text to enable the button. */
  requireText?: string;
  error?: string | null;
  children?: ReactNode;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  tone = 'primary',
  loading = false,
  requireText,
  error,
  children,
}: ConfirmDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onClose={onClose} title={title} description={description}>
      <ConfirmBody
        onClose={onClose}
        onConfirm={onConfirm}
        confirmLabel={confirmLabel}
        tone={tone}
        loading={loading}
        requireText={requireText}
        error={error}
        cancelLabel={t('common.cancel')}
      >
        {children}
      </ConfirmBody>
    </Dialog>
  );
}

// Separate component so the "type to confirm" state resets whenever the dialog reopens.
function ConfirmBody({
  onClose,
  onConfirm,
  confirmLabel,
  cancelLabel,
  tone,
  loading,
  requireText,
  error,
  children,
}: Pick<ConfirmDialogProps, 'onClose' | 'onConfirm' | 'confirmLabel' | 'tone' | 'loading' | 'requireText' | 'error' | 'children'> & {
  cancelLabel: string;
}) {
  const { t } = useTranslation();
  const [typed, setTyped] = useState('');
  const blocked = requireText !== undefined && typed.trim() !== requireText;
  return (
    <>
      {children}
      {requireText !== undefined && (
        <TextField
          label={t('common.typeToConfirm', { text: requireText })}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoComplete="off"
        />
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <DialogActions>
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading} disabled={blocked}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </>
  );
}
