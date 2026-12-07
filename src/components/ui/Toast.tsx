import React from 'react';
import { motion, AnimatePresence } from 'motion/react';

export type ToastVariant = 'success' | 'info' | 'warning' | 'danger';

export interface ToastItem {
  id: string;
  message: string;
  variant?: ToastVariant;
  undoLabel?: string;
  onUndo?: () => void;
}

const VARIANT_STYLES: Record<
  ToastVariant,
  { border: string; icon: string; iconColor: string }
> = {
  success: {
    border: 'border-success/45',
    icon: 'check_circle',
    iconColor: 'text-success',
  },
  info: {
    border: 'border-primary/45',
    icon: 'info',
    iconColor: 'text-primary',
  },
  warning: {
    border: 'border-warning/45',
    icon: 'warning',
    iconColor: 'text-warning',
  },
  danger: {
    border: 'border-danger/45',
    icon: 'error',
    iconColor: 'text-danger',
  },
};

export const ToastContainer: React.FC<{
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  return (
    <div
      aria-live="polite"
      className="fixed top-20 right-4 sm:right-6 z-[150] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:w-auto pointer-events-none"
    >
      <AnimatePresence>
        {toasts.map((t) => {
          const style = VARIANT_STYLES[t.variant || 'success'];
          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: -10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className={`pointer-events-auto bg-surface-container-high/95 backdrop-blur-xl px-4 py-3 rounded-xl shadow-2xl border ${style.border} flex items-center gap-3 text-xs`}
            >
              <span
                className={`material-symbols-outlined text-[19px] shrink-0 ${style.iconColor}`}
                aria-hidden="true"
              >
                {style.icon}
              </span>
              <p className="font-medium text-on-surface leading-snug flex-1">
                {t.message}
              </p>
              {t.onUndo && (
                <button
                  type="button"
                  onClick={() => {
                    t.onUndo?.();
                    onDismiss(t.id);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-primary text-on-primary font-semibold hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
                >
                  {t.undoLabel || 'Deshacer'}
                </button>
              )}
              <button
                type="button"
                onClick={() => onDismiss(t.id)}
                aria-label="Cerrar notificación"
                className="text-outline hover:text-on-surface p-1 rounded-md shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  close
                </span>
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
