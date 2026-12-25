import { useId, type InputHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes } from 'react';
import { cx } from './cx.ts';
import styles from './Field.module.css';

interface Shell {
  label: string;
  hint?: ReactNode;
  error?: string | undefined;
}

function Around({ id, label, hint, error, children }: Shell & { id: string; children: ReactNode }) {
  return (
    <div className={cx(styles['field'], error && styles['bad'])}>
      <label className={styles['label']} htmlFor={id}>
        {label}
      </label>
      {children}
      {hint && (
        <p className={styles['hint']} id={`${id}-hint`}>
          {hint}
        </p>
      )}
      <p className={styles['error']} id={`${id}-error`} role="alert">
        {error}
      </p>
    </div>
  );
}

const describedBy = (id: string, hint: unknown, error: unknown) =>
  cx(Boolean(hint) && `${id}-hint`, Boolean(error) && `${id}-error`) || undefined;

type TextFieldProps = Shell & InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> };

export function TextField({ label, hint, error, className, ref, ...rest }: TextFieldProps) {
  const id = useId();
  return (
    <Around id={id} label={label} hint={hint} error={error}>
      <input
        {...rest}
        ref={ref}
        id={id}
        className={cx(styles['input'], className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
      />
    </Around>
  );
}

type SelectFieldProps = Shell & SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode };

export function SelectField({ label, hint, error, children, className, ...rest }: SelectFieldProps) {
  const id = useId();
  return (
    <Around id={id} label={label} hint={hint} error={error}>
      <select
        {...rest}
        id={id}
        className={cx(styles['input'], styles['select'], className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
      >
        {children}
      </select>
    </Around>
  );
}
