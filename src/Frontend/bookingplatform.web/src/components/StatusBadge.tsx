import type { ReactNode } from 'react';
import type { BookingStatus } from '../api';
import { BOOKING_STATUS_LABEL, bookingStatusTone } from '../lib/format';
import type { Tone } from '../lib/format';
import { classNames } from '../lib/classNames';
import styles from './StatusBadge.module.css';

export interface BadgeProps {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}

/** Цветная метка: статус, признак активности, тип ресурса. */
export function Badge({ tone = 'neutral', className, children }: BadgeProps) {
  return <span className={classNames(styles.badge, styles[tone], className)}>{children}</span>;
}

/** Статус брони с человекочитаемой подписью. */
export function StatusBadge({ status, className }: { status: BookingStatus; className?: string }) {
  return (
    <Badge tone={bookingStatusTone(status)} className={className}>
      {BOOKING_STATUS_LABEL[status] ?? status}
    </Badge>
  );
}
