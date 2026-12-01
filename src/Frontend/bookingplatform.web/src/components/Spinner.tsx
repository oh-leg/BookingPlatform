import styles from './Spinner.module.css';

export interface SpinnerProps {
  /** Текст рядом с индикатором; для скринридеров — единственная подпись. */
  label?: string;
}

/** Индикатор ожидания на токенах темы. */
export function Spinner({ label = 'Загрузка…' }: SpinnerProps) {
  return (
    <div className={styles.wrap} role="status" aria-live="polite">
      <span className={styles.ring} aria-hidden="true" />
      <span className={styles.label}>{label}</span>
    </div>
  );
}
