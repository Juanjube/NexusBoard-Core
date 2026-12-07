import React from 'react';
import { Button } from './Button';

export type EmptyStateIllustration =
  | 'kanban'
  | 'agenda'
  | 'files'
  | 'mindmap'
  | 'team'
  | 'search';

export interface EmptyStateProps {
  illustration?: EmptyStateIllustration;
  title: string;
  description: string;
  actionLabel?: string;
  actionIcon?: string;
  onAction?: () => void;
  compact?: boolean;
  className?: string;
}

const IllustrationSvg: React.FC<{ type: EmptyStateIllustration }> = ({ type }) => {
  switch (type) {
    case 'kanban':
      return (
        <svg viewBox="0 0 120 88" className="w-24 h-18 text-primary" fill="none" aria-hidden="true">
          <rect x="8" y="12" width="30" height="64" rx="6" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="4 3" />
          <rect x="45" y="12" width="30" height="64" rx="6" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.5" />
          <rect x="82" y="12" width="30" height="64" rx="6" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="4 3" />
          <rect x="50" y="20" width="20" height="12" rx="3" fill="currentColor" fillOpacity="0.22" />
          <circle cx="60" cy="48" r="7" stroke="currentColor" strokeWidth="1.6" />
          <path d="M57 48h6M60 45v6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'agenda':
      return (
        <svg viewBox="0 0 120 88" className="w-24 h-18 text-primary" fill="none" aria-hidden="true">
          <rect x="20" y="16" width="80" height="58" rx="8" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.6" />
          <line x1="20" y1="32" x2="100" y2="32" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
          <line x1="42" y1="10" x2="42" y2="22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <line x1="78" y1="10" x2="78" y2="22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="60" cy="52" r="10" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.5" />
          <path d="M60 47v5l3.5 2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'files':
      return (
        <svg viewBox="0 0 120 88" className="w-24 h-18 text-primary" fill="none" aria-hidden="true">
          <path d="M18 24a6 6 0 0 1 6-6h22l8 8h42a6 6 0 0 1 6 6v36a6 6 0 0 1-6 6H24a6 6 0 0 1-6-6V24Z" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.6" />
          <rect x="40" y="38" width="40" height="24" rx="4" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.4" />
          <path d="M52 50h16M60 44v12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'mindmap':
      return (
        <svg viewBox="0 0 120 88" className="w-24 h-18 text-primary" fill="none" aria-hidden="true">
          <circle cx="60" cy="44" r="12" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="24" cy="24" r="7" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.5" />
          <circle cx="96" cy="24" r="7" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.5" />
          <circle cx="26" cy="66" r="7" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.5" />
          <circle cx="94" cy="66" r="7" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.5" />
          <path d="M49 38L30 27M71 38L90 27M49 50L32 62M71 50L88 62" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="3 3" />
        </svg>
      );
    case 'team':
      return (
        <svg viewBox="0 0 120 88" className="w-24 h-18 text-primary" fill="none" aria-hidden="true">
          <circle cx="60" cy="34" r="11" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.6" />
          <path d="M38 66c0-11 10-18 22-18s22 7 22 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="28" cy="40" r="7" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.4" />
          <circle cx="92" cy="40" r="7" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.4" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 120 88" className="w-24 h-18 text-primary" fill="none" aria-hidden="true">
          <circle cx="54" cy="40" r="18" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="1.8" />
          <path d="M68 54l16 16" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M48 40h12" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
  }
};

export const EmptyState: React.FC<EmptyStateProps> = ({
  illustration = 'search',
  title,
  description,
  actionLabel,
  actionIcon = 'add',
  onAction,
  compact = false,
  className = '',
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center rounded-xl border border-dashed border-outline-variant/45 bg-surface-container-low/50 ${
        compact ? 'px-4 py-6 gap-2.5' : 'px-6 py-10 gap-3.5'
      } ${className}`}
    >
      <IllustrationSvg type={illustration} />
      <div className="max-w-sm space-y-1">
        <h3 className="nx-h3 text-on-surface font-semibold text-sm sm:text-base">
          {title}
        </h3>
        <p className="text-xs sm:text-[13px] text-on-surface-variant leading-relaxed">
          {description}
        </p>
      </div>
      {actionLabel && onAction && (
        <Button variant="primary" size="sm" icon={actionIcon} onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
};
