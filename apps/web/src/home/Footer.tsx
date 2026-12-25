import { Link } from 'react-router-dom';
import badge from '../art/badge.svg';
import { Scene } from '../art/Scene.tsx';
import { Strip } from '../art/Strip.tsx';
import { s } from '../strings.ts';
import styles from './Footer.module.css';

export function Footer() {
  return (
    <footer className={styles['footer']}>
      <Strip name="dividers/party-lights" motion="sway" className={styles['lights']} />
      <Strip name="dividers/skyline-purple" className={styles['skyline']} />
      <Scene name="footer-truck" label={s.footer.truck} className={styles['truck']} />
      <div className={styles['ground']}>
        <p className={styles['brand']}>
          <img src={badge} alt="" width={72} height={72} />
          <span>
            <strong>
              {s.brand} {s.trip}
            </strong>
            <br />
            {s.footer.line}
          </span>
        </p>
        <nav>
          <Link to="/order">{s.footer.track}</Link>
          <Link to="/crew">{s.footer.crew}</Link>
        </nav>
      </div>
    </footer>
  );
}
