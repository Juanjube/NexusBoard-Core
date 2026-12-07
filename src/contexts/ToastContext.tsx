import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { ToastContainer, ToastItem, ToastVariant } from '../components/ui/Toast';

interface ShowToastOptions {
  message: string;
  variant?: ToastVariant;
  durationMs?: number;
  undoLabel?: string;
  onUndo?: () => void;
}

interface ToastContextValue {
  showToast: (options: ShowToastOptions | string, variant?: ToastVariant) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Record<string, number>>({});

  const dismissToast = useCallback((id: string) => {
    if (timersRef.current[id]) {
      window.clearTimeout(timersRef.current[id]);
      delete timersRef.current[id];
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (options: ShowToastOptions | string, fallbackVariant: ToastVariant = 'success') => {
      const normalized: ShowToastOptions =
        typeof options === 'string'
          ? { message: options, variant: fallbackVariant }
          : options;

      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const duration = normalized.durationMs ?? (normalized.onUndo ? 5000 : 4200);

      setToasts((prev) => [
        ...prev.slice(-3),
        {
          id,
          message: normalized.message,
          variant: normalized.variant || 'success',
          undoLabel: normalized.undoLabel,
          onUndo: normalized.onUndo,
        },
      ]);

      timersRef.current[id] = window.setTimeout(() => {
        dismissToast(id);
      }, duration);
    },
    [dismissToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast debe usarse dentro de ToastProvider');
  }
  return ctx;
}
