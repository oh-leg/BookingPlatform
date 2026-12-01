import type { ReactNode } from 'react';
import { classNames } from '../lib/classNames';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import styles from './Alert.module.css';

export type AlertTone = 'error' | 'warning' | 'success' | 'info';

export interface AlertProps {
  tone?: AlertTone;
  /** Короткий заголовок над текстом. */
  title?: string;
  className?: string;
  children: ReactNode;
}

const TONE_ICON: Record<AlertTone, IconName> = {
  error: 'closeCircle',
  warning: 'warning',
  success: 'checkCircle',
  info: 'info'
};

/** Сообщение о проблеме или результате операции. */
export function Alert({ tone = 'error', title, className, children }: AlertProps) {
  return (
    <div
      className={classNames(styles.alert, styles[tone], className)}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <Icon name={TONE_ICON[tone]} size={18} className={styles.icon} />
      <div className={styles.content}>
        {title !== undefined && <p className={styles.title}>{title}</p>}
        <div className={styles.text}>{children}</div>
      </div>
    </div>
  );
}
