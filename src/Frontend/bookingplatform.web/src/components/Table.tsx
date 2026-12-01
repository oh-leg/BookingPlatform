import type { ReactNode } from 'react';
import { classNames } from '../lib/classNames';
import styles from './Table.module.css';

export interface TableProps {
  /** Содержимое: thead/tbody с ячейками th/td. */
  children: ReactNode;
  className?: string;
}

/** Таблица с горизонтальной прокруткой на узких экранах. */
export function Table({ children, className }: TableProps) {
  return (
    <div className={classNames(styles.wrap, className)}>
      <table className={styles.table}>{children}</table>
    </div>
  );
}
