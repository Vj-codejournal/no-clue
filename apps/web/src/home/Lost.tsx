import { Link } from 'react-router-dom';
import { Scene } from '../art/Scene.tsx';
import { s } from '../strings.ts';
import { buttonClass } from '../ui/index.ts';
import styles from './Lost.module.css';

export function Lost() {
  return (
    <section className={styles['lost']}>
      <Scene name="auto-small" className={styles['auto']} />
      <h1>{s.lost.title}</h1>
      <p>{s.lost.body}</p>
      <Link className={buttonClass({ size: 'lg' })} to="/">
        {s.lost.home}
      </Link>
    </section>
  );
}
