import styles from './Toasts.module.css';

export interface ToastItem {
  id: number;
  text: string;
}

/** Messages at the bottom of the screen, read out by screen readers as they arrive. */
export function Toasts({ items }: { items: ToastItem[] }) {
  return (
    <div className={styles['toasts']} role="status" aria-live="polite">
      {items.map((item) => (
        <p key={item.id} className={styles['toast']}>
          {item.text}
        </p>
      ))}
    </div>
  );
}
