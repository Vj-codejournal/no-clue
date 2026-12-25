import { memo } from 'react';
import { Scene, sceneNames, type SceneName } from '../art/Scene.tsx';
import { cx } from '../ui/index.ts';
import styles from './Stamp.module.css';

const hasScene = (name: string): name is SceneName => sceneNames.has(name);

interface StampProps {
  id: string;
  visited: boolean;
  /** Keeps the picture still. */
  still?: boolean;
  className?: string | undefined;
}

/** A city's postage stamp, cancelled with a postmark once the auto has been there. */
export const Stamp = memo(function Stamp({ id, visited, still = false, className }: StampProps) {
  const name = `stamps/${id}`;
  return (
    <span className={cx(styles['stamp'], className)}>
      {hasScene(name) && <Scene name={name} still={still} />}
      {visited && <Scene name="stamps/_postmark" className={styles['postmark']} />}
    </span>
  );
});
