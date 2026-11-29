import { create } from 'zustand';

export type NotificationTone = 'success' | 'error' | 'info';

export interface AppNotification {
  id: string;
  tone: NotificationTone;
  message: string;
}

interface NotificationState {
  notifications: AppNotification[];
  push: (tone: NotificationTone, message: string) => void;
  dismiss: (id: string) => void;
}

const AUTO_DISMISS_MS = 6000;

function createId(): string {
  return `notification-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export const useNotificationStore = create<NotificationState>()((set) => ({
  notifications: [],
  push: (tone, message) => {
    const id = createId();
    set((state) => ({
      notifications: [...state.notifications, { id, tone, message }],
    }));
    setTimeout(() => {
      set((state) => ({
        notifications: state.notifications.filter((notification) => notification.id !== id),
      }));
    }, AUTO_DISMISS_MS);
  },
  dismiss: (id) => {
    set((state) => ({
      notifications: state.notifications.filter((notification) => notification.id !== id),
    }));
  },
}));

export function notifySuccess(message: string): void {
  useNotificationStore.getState().push('success', message);
}

export function notifyError(message: string): void {
  useNotificationStore.getState().push('error', message);
}

export function notifyInfo(message: string): void {
  useNotificationStore.getState().push('info', message);
}
