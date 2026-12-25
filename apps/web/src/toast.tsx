import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ApiError } from '@by/shared';
import { s } from './strings.ts';
import { Toasts, type ToastItem } from './ui/index.ts';

const Context = createContext<(text: string) => void>(() => {});
export const useToast = () => useContext(Context);

/** Words for anything that went wrong, never the raw error. */
export const problemText = (error: unknown): string => s.errors[error instanceof ApiError ? error.code : 'server'];

const SHOWN_FOR = 4_500;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const lastId = useRef(0);
  useEffect(() => {
    const running = timers.current;
    return () => running.forEach(clearTimeout);
  }, []);
  const show = useCallback((text: string) => {
    const id = (lastId.current += 1);
    setItems((old) => [...old.slice(-1), { id, text }]);
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      setItems((old) => old.filter((t) => t.id !== id));
    }, SHOWN_FOR);
    timers.current.add(timer);
  }, []);
  return (
    <Context value={show}>
      {children}
      <Toasts items={items} />
    </Context>
  );
}
