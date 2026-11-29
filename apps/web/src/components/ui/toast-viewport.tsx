import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useNotificationStore, type NotificationTone } from '@/stores/notification.store';
import { cn } from '@/lib/utils';

const TONE_CLASSES: Record<NotificationTone, string> = {
  success: 'border-success-border bg-success-soft text-success',
  error: 'border-danger-border bg-danger-soft text-danger',
  info: 'border-info-border bg-info-soft text-info',
};

const TONE_ICONS: Record<NotificationTone, typeof Info> = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

export function ToastViewport() {
  const notifications = useNotificationStore((state) => state.notifications);
  const dismiss = useNotificationStore((state) => state.dismiss);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 sm:items-end"
      aria-live="polite"
      aria-atomic="false"
    >
      {notifications.map((notification) => {
        const Icon = TONE_ICONS[notification.tone];

        return (
          <div
            key={notification.id}
            role={notification.tone === 'error' ? 'alert' : 'status'}
            className={cn(
              'pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-lg border px-4 py-3 shadow-md',
              TONE_CLASSES[notification.tone],
            )}
          >
            <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <p className="min-w-0 flex-1 text-sm leading-5">{notification.message}</p>
            <button
              type="button"
              onClick={() => {
                dismiss(notification.id);
              }}
              className="rounded p-0.5 opacity-70 transition-opacity hover:opacity-100"
              aria-label="Fermer la notification"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
