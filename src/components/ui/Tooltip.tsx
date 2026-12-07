import React, { useState } from 'react';
import { createPortal } from 'react-dom';

export interface TooltipProps {
  content: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
  children: React.ReactElement;
}

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  placement = 'top',
  children,
}) => {
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);

  const show = (el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    if (placement === 'right') {
      setCoords({ top: rect.top + rect.height / 2, left: rect.right + 8 });
    } else if (placement === 'left') {
      setCoords({ top: rect.top + rect.height / 2, left: rect.left - 8 });
    } else if (placement === 'bottom') {
      setCoords({ top: rect.bottom + 8, left: rect.left + rect.width / 2 });
    } else {
      setCoords({ top: rect.top - 8, left: rect.left + rect.width / 2 });
    }
  };

  const hide = () => setCoords(null);

  const transformClass =
    placement === 'right'
      ? '-translate-y-1/2'
      : placement === 'left'
      ? '-translate-x-full -translate-y-1/2'
      : placement === 'bottom'
      ? '-translate-x-1/2'
      : '-translate-x-1/2 -translate-y-full';

  return (
    <span
      className="inline-flex"
      onMouseEnter={(e) => show(e.currentTarget)}
      onMouseLeave={hide}
      onFocus={(e) => show(e.currentTarget)}
      onBlur={hide}
    >
      {children}
      {coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="tooltip"
            style={{ top: coords.top, left: coords.left }}
            className={`fixed ${transformClass} px-2.5 py-1.5 rounded-lg bg-inverse-surface text-inverse-on-surface text-xs font-medium shadow-xl border border-outline-variant/30 whitespace-nowrap z-[140] pointer-events-none`}
          >
            {content}
          </div>,
          document.body
        )}
    </span>
  );
};
