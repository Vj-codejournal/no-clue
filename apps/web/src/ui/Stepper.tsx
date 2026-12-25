import styles from './Stepper.module.css';

interface StepperProps {
  value: number;
  max: number;
  onChange: (value: number) => void;
  /** Spoken names, for example "One box less". */
  lessLabel: string;
  moreLabel: string;
  valueLabel: string;
}

export function Stepper({ value, max, onChange, lessLabel, moreLabel, valueLabel }: StepperProps) {
  return (
    <div className={styles['stepper']} role="group">
      <button type="button" aria-label={lessLabel} onClick={() => onChange(value - 1)}>
        <span aria-hidden="true">−</span>
      </button>
      <output aria-label={valueLabel}>
        <span key={value} className={styles['value']}>
          {value}
        </span>
      </output>
      <button type="button" aria-label={moreLabel} disabled={value >= max} onClick={() => onChange(value + 1)}>
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}
