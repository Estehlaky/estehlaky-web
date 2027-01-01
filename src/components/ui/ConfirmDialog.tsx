/// <reference types="sweetalert2" />
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { CircleAlert, type LucideIcon } from 'lucide-react';
import Swal from 'sweetalert2/dist/sweetalert2.js';
import 'sweetalert2/dist/sweetalert2.min.css';
import { Button } from './Button';
import { TextField } from './Fields';
import './confirm.css';

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  icon?: LucideIcon;
  tone?: 'danger' | 'primary';
  loading?: boolean;
  requireText?: string;
  error?: string | null;
  children?: ReactNode;
}

export function ConfirmDialog({ open, ...props }: ConfirmDialogProps) {
  return open ? <OpenAlert {...props} /> : null;
}

// SweetAlert2 handles the modal, keyboard trap and dismissal. A portal keeps dynamic
// text escaped by React and preserves form state while a request runs or fails.
function OpenAlert(props: Omit<ConfirmDialogProps, 'open'>) {
  const { t } = useTranslation();
  const { title, description, children, requireText, onConfirm, onClose, loading, error,
    tone = 'primary', icon: Icon = CircleAlert, confirmLabel, cancelLabel } = props;
  const [typed, setTyped] = useState('');
  const [host] = useState(() => document.createElement('div'));
  const marker = useRef<HTMLSpanElement>(null);
  const latest = useRef(props);
  const id = useId();
  useLayoutEffect(() => { latest.current = props; });

  useLayoutEffect(() => {
    // A native modal makes body-level siblings inert. Mount inside it when nested.
    const parent = marker.current?.closest<HTMLDialogElement>('dialog[open]') ?? document.body;
    const previous = document.activeElement;
    let mounted = true;
    void Swal.fire({
      target: parent,
      html: host,
      showConfirmButton: false,
      animation: false,
      heightAuto: false,
      returnFocus: false,
      allowOutsideClick: () => !latest.current.loading,
      allowEscapeKey: () => !latest.current.loading,
      customClass: { container: 'decision-layer', popup: 'decision-card', htmlContainer: 'decision-content' },
      willOpen(popup) {
        popup.setAttribute('role', 'alertdialog');
        popup.setAttribute('aria-labelledby', id + '-title');
        popup.setAttribute('aria-describedby', id + '-description');
      },
      willClose() {
        if (mounted) latest.current.onClose();
      },
    });
    host.querySelector<HTMLElement>('input, textarea, .decision-cancel')?.focus({ preventScroll: true });
    return () => {
      mounted = false;
      if (Swal.getPopup()?.contains(host)) Swal.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, [host, id]);

  return (
    <>
      <span hidden ref={marker} />
      {createPortal(
        <div className="decision" data-tone={tone} aria-busy={!!loading}>
          <span className="decision-icon"><Icon aria-hidden size={27} strokeWidth={1.85} /></span>
          <h2 id={id + '-title'}>{title}</h2>
          <p id={id + '-description'}>{description}</p>
          {children}
          {requireText !== undefined && (
            <TextField
              label={t('common.typeToConfirm', { text: requireText })}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              disabled={loading}
              autoComplete="off"
            />
          )}
          {error && <p role="alert" className="field-error">{error}</p>}
          <div className="decision-buttons">
            <Button className="decision-cancel" variant="secondary" disabled={loading} onClick={onClose}>
              {cancelLabel ?? t('common.cancel')}
            </Button>
            <Button className="decision-confirm" variant={tone} loading={loading} onClick={onConfirm}
              disabled={requireText !== undefined && typed.trim() !== requireText}>
              {confirmLabel}
            </Button>
          </div>
        </div>, host)}
    </>
  );
}
