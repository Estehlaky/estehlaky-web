import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';

interface FieldFrameProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}

function FieldFrame({ id, label, error, hint, children }: FieldFrameProps) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="field-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, error?: string, hint?: string) {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined;
}

interface TextFieldProps extends ComponentProps<'input'> {
  label: string;
  error?: string;
  hint?: string;
}

export function TextField({ label, error, hint, id, className, ...rest }: TextFieldProps) {
  const uid = useId();
  const fid = id ?? uid;
  return (
    <FieldFrame id={fid} label={label} error={error} hint={hint}>
      <input
        id={fid}
        className={cn('input', className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fid, error, hint)}
        {...rest}
      />
    </FieldFrame>
  );
}

export function PasswordField({ label, error, hint, id, className, ...rest }: TextFieldProps) {
  const { t } = useTranslation();
  const uid = useId();
  const fid = id ?? uid;
  const [visible, setVisible] = useState(false);
  return (
    <FieldFrame id={fid} label={label} error={error} hint={hint}>
      <div className="input-wrap">
        <input
          id={fid}
          className={cn('input', 'input-with-affix', className)}
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fid, error, hint)}
          {...rest}
        />
        <button
          type="button"
          className="input-affix"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? t('common.hidePassword') : t('common.showPassword')}
          aria-pressed={visible}
        >
          {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </div>
    </FieldFrame>
  );
}

interface SelectFieldProps extends ComponentProps<'select'> {
  label: string;
  error?: string;
  hint?: string;
}

export function SelectField({ label, error, hint, id, className, children, ...rest }: SelectFieldProps) {
  const uid = useId();
  const fid = id ?? uid;
  return (
    <FieldFrame id={fid} label={label} error={error} hint={hint}>
      <select
        id={fid}
        className={cn('input', 'select', className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fid, error, hint)}
        {...rest}
      >
        {children}
      </select>
    </FieldFrame>
  );
}

interface TextAreaFieldProps extends ComponentProps<'textarea'> {
  label: string;
  error?: string;
  hint?: string;
}

export function TextAreaField({ label, error, hint, id, className, ...rest }: TextAreaFieldProps) {
  const uid = useId();
  const fid = id ?? uid;
  return (
    <FieldFrame id={fid} label={label} error={error} hint={hint}>
      <textarea
        id={fid}
        className={cn('input', 'textarea', className)}
        rows={3}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fid, error, hint)}
        {...rest}
      />
    </FieldFrame>
  );
}

export function CheckField({ label, hint, id, ...rest }: Omit<ComponentProps<'input'>, 'type'> & { label: string; hint?: string }) {
  const uid = useId();
  const fid = id ?? uid;
  return (
    <div className="check">
      <input id={fid} type="checkbox" aria-describedby={hint ? `${fid}-hint` : undefined} {...rest} />
      <label htmlFor={fid}>{label}</label>
      {hint && (
        <p id={`${fid}-hint`} className="field-hint">
          {hint}
        </p>
      )}
    </div>
  );
}
