import type { ReactNode } from 'react';
import { classNames } from '../lib/classNames';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import styles from './EmptyState.module.css';

export interface EmptyStateProps {
  icon?: IconName;
  title: string;
  description?: ReactNode;
  /** Действие: кнопка или ссылка. */
  action?: ReactNode;
  className?: string;
}

/** Заглушка «здесь пока ничего нет» с возможным призывом к действию. */
export function EmptyState({ icon = 'info', title, description, action, className }: EmptyStateProps) {
  return (
    <div className={classNames(styles.empty, className)}>
      <span className={styles.icon} aria-hidden="true">
        <Icon name={icon} size={26} />
      </span>
      <p className={styles.title}>{title}</p>
      {description !== undefined && <div className={styles.description}>{description}</div>}
      {action !== undefined && <div className={styles.action}>{action}</div>}
    </div>
  );
}
