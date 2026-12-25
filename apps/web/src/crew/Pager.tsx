import { s } from '../strings.ts';
import { Button } from '../ui/index.ts';
import styles from './Crew.module.css';

export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages === 1) return null;
  return (
    <div className={styles['pager']}>
      <Button tone="paper" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        {s.crew.previous}
      </Button>
      <p>{s.crew.page(page, pages)}</p>
      <Button tone="paper" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        {s.crew.nextPage}
      </Button>
    </div>
  );
}
