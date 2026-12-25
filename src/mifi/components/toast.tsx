import { AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { onAlertMessages } from '@mifi/lib/notify';
import { useColors } from '@mifi/theme';

type ToastTone = 'success' | 'error';

interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
}

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
}

const confirmListeners = new Set<(req: ConfirmRequest) => void>();

export function requestConfirm(req: ConfirmRequest): void {
  confirmListeners.forEach((fn) => fn(req));
}

const ToastContext = createContext<ToastApi>({ success: () => {}, error: () => {} });

export function useToast(): ToastApi {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const c = useColors();
  const [toast, setToast] = useState<{ message: string; tone: ToastTone; id: number } | null>(null);
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((message: string, tone: ToastTone) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ message, tone, id: Date.now() });
    timer.current = setTimeout(() => {
      setToast(null);
    }, tone === 'error' ? 4200 : 2800);
  }, []);

  useEffect(() => {
    const unsubAlert = onAlertMessages((messages) => {
      if (messages[0]) {
        show(`${messages[0].title}: ${messages[0].body}`, 'error');
      }
    });
    const handleConfirm = (req: ConfirmRequest) => setConfirmReq(req);
    confirmListeners.add(handleConfirm);
    return () => {
      unsubAlert();
      confirmListeners.delete(handleConfirm);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [show]);

  const api = useMemo<ToastApi>(
    () => ({
      success: (message) => show(message, 'success'),
      error: (message) => show(message, 'error'),
    }),
    [show]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-2.5 rounded-[14px] px-4 py-3 shadow-lg transition-all"
          style={{
            backgroundColor: c.scheme === 'dark' ? '#F1F5F9' : '#0F172A',
            color: c.scheme === 'dark' ? '#0F172A' : '#F8FAFC',
          }}
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
          ) : (
            <AlertCircle className="h-5 w-5 shrink-0 text-red-500" />
          )}
          <span className="flex-1 text-sm font-medium leading-snug">{toast.message}</span>
        </div>
      ) : null}

      {confirmReq ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmReq(null)}
        >
          <div
            className="w-full max-w-sm rounded-[20px] border p-5 shadow-2xl"
            style={{ backgroundColor: c.card, borderColor: c.border, color: c.text }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold tracking-tight" style={{ color: c.text }}>
              {confirmReq.title}
            </h3>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed" style={{ color: c.sub }}>
              {confirmReq.message}
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmReq(null)}
                className="flex-1 cursor-pointer rounded-[14px] px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-85"
                style={{ backgroundColor: c.input, color: c.text }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const fn = confirmReq.onConfirm;
                  setConfirmReq(null);
                  fn();
                }}
                className="flex-1 cursor-pointer rounded-[14px] px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: confirmReq.destructive ? c.danger : c.accent,
                  color: '#FFFFFF',
                }}
              >
                {confirmReq.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </ToastContext.Provider>
  );
}
