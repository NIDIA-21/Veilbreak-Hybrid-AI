// src/components/UI/NotificationToast.tsx
// Game notification system — shows GM story events and world alerts.

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Info, CheckCircle, Skull } from 'lucide-react';
import styles from './NotificationToast.module.css';
import type { Notification } from '../../types';

interface NotificationToastProps {
  notifications: Notification[];
  onDismiss: (id: string) => void;
}

const ICONS = {
  info: <Info size={14} />,
  warning: <AlertTriangle size={14} />,
  danger: <Skull size={14} />,
  success: <CheckCircle size={14} />,
};

const NotificationToast: React.FC<NotificationToastProps> = ({ notifications, onDismiss }) => {
  return (
    <div className={styles.container}>
      {notifications.map((n) => (
        <ToastItem key={n.id} notification={n} onDismiss={onDismiss} />
      ))}
    </div>
  );
};

const ToastItem: React.FC<{ notification: Notification; onDismiss: (id: string) => void }> = ({
  notification: n,
  onDismiss,
}) => {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const duration = n.duration ?? 5000;
    const exitTimer = setTimeout(() => setExiting(true), duration - 400);
    const removeTimer = setTimeout(() => onDismiss(n.id), duration);
    return () => {
      clearTimeout(exitTimer);
      clearTimeout(removeTimer);
    };
  }, [n, onDismiss]);

  return (
    <div
      className={`${styles.toast} ${styles[n.type]} ${exiting ? styles.exiting : ''}`}
      onClick={() => onDismiss(n.id)}
    >
      <div className={styles.icon}>{ICONS[n.type]}</div>
      <div className={styles.content}>
        <div className={styles.title}>{n.title}</div>
        <div className={styles.message}>{n.message}</div>
      </div>
    </div>
  );
};

export default NotificationToast;
