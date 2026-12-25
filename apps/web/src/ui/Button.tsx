import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import styles from './Button.module.css';
import { cx } from './cx.ts';

export type ButtonTone = 'orange' | 'lime' | 'paper' | 'night' | 'quiet';
interface Look {
  tone?: ButtonTone;
  size?: 'md' | 'lg';
  wide?: boolean;
}

/** The class names of a button, for links that are drawn by a router. */
export const buttonClass = ({ tone = 'orange', size = 'md', wide = false }: Look = {}): string =>
  cx(styles['button'], styles[tone], styles[size], wide && styles['wide']);

interface ButtonProps extends Look, ButtonHTMLAttributes<HTMLButtonElement> {
  /** Shows a spinner and ignores presses while something is being sent. */
  busy?: boolean;
  children: ReactNode;
}

export function Button({ tone, size, wide, busy = false, className, children, onClick, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      className={cx(buttonClass({ ...(tone && { tone }), ...(size && { size }), ...(wide && { wide }) }), className)}
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
      onClick={(event) => {
        if (busy) event.preventDefault();
        else onClick?.(event);
      }}
    >
      {busy && <span className={styles['spinner']} aria-hidden="true" />}
      <span className={styles['label']}>{children}</span>
    </button>
  );
}

export function LinkButton({ tone, size, wide, className, children, ...rest }: Look & AnchorHTMLAttributes<HTMLAnchorElement> & { children: ReactNode }) {
  return (
    <a {...rest} className={cx(buttonClass({ ...(tone && { tone }), ...(size && { size }), ...(wide && { wide }) }), className)}>
      <span className={styles['label']}>{children}</span>
    </a>
  );
}
