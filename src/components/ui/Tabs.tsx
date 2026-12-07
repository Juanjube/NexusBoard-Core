import React, { useRef } from 'react';

export interface TabItem {
  id: string;
  label: string;
  icon?: string;
  badge?: string | number;
}

export interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  items,
  activeId,
  onChange,
  className = '',
}) => {
  const listRef = useRef<HTMLDivElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const nextIdx = (idx + 1) % items.length;
      onChange(items[nextIdx].id);
      const btns = listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
      btns?.[nextIdx]?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prevIdx = (idx - 1 + items.length) % items.length;
      onChange(items[prevIdx].id);
      const btns = listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
      btns?.[prevIdx]?.focus();
    }
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      className={`inline-flex items-center gap-1 p-1 rounded-xl bg-surface-container border border-outline-variant/30 overflow-x-auto no-scrollbar ${className}`}
    >
      {items.map((tab, idx) => {
        const isActive = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              isActive
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high/60'
            }`}
          >
            {tab.icon && (
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {tab.icon}
              </span>
            )}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono tabular-nums ${
                  isActive
                    ? 'bg-on-primary/15 text-on-primary'
                    : 'bg-surface-container-high text-on-surface-variant'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
