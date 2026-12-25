import type { AlertMessage } from './alerts';

export type PermissionState = 'granted' | 'denied' | 'undetermined' | 'unavailable';

const alertListeners = new Set<(messages: AlertMessage[]) => void>();

export function onAlertMessages(listener: (messages: AlertMessage[]) => void): () => void {
  alertListeners.add(listener);
  return () => {
    alertListeners.delete(listener);
  };
}

export async function notificationPermission(): Promise<PermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'granted'; // In-app toast alerts always work in the web studio
  }
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return 'undetermined';
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return true;
  if (Notification.permission === 'granted') return true;
  try {
    const result = await Notification.requestPermission();
    return result === 'granted' || result === 'default';
  } catch {
    return true;
  }
}

export async function present(messages: AlertMessage[]): Promise<void> {
  if (messages.length === 0) return;
  alertListeners.forEach((fn) => fn(messages));
  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    for (const msg of messages) {
      try {
        new Notification(msg.title, { body: msg.body, tag: msg.key });
      } catch {
        // Ignore browser notification restrictions inside iframes
      }
    }
  }
}
