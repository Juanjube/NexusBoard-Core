import React, { useState } from 'react';
import { PresenceStatus } from '../../types';
import { getPresenceMeta } from '../../utils/presence';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export interface AvatarProps {
  name: string;
  src?: string;
  letter?: string;
  color?: string;
  size?: AvatarSize;
  presence?: PresenceStatus;
  className?: string;
}

const SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: 'w-6 h-6 text-[11px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-lg',
  xl: 'w-20 h-20 text-2xl',
};

const DOT_SIZES: Record<AvatarSize, string> = {
  xs: 'w-2 h-2',
  sm: 'w-2.5 h-2.5',
  md: 'w-3 h-3',
  lg: 'w-3.5 h-3.5',
  xl: 'w-4 h-4',
};

export const Avatar: React.FC<AvatarProps> = ({
  name,
  src,
  letter,
  color = 'var(--nx-primary)',
  size = 'sm',
  presence,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const initials =
    letter ||
    name
      .split(' ')
      .filter(Boolean)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

  const presenceMeta = presence ? getPresenceMeta(presence) : null;

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {src && !imgFailed ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`${SIZE_CLASSES[size]} rounded-full object-cover ring-1 ring-outline-variant/50 shadow-sm`}
        />
      ) : (
        <div
          aria-label={name}
          style={{ backgroundColor: color }}
          className={`${SIZE_CLASSES[size]} rounded-full flex items-center justify-center text-white font-bold ring-1 ring-outline-variant/30 shadow-sm select-none`}
        >
          {initials}
        </div>
      )}
      {presenceMeta && (
        <span
          title={presenceMeta.label}
          className={`absolute -bottom-0.5 -right-0.5 ${DOT_SIZES[size]} rounded-full ${presenceMeta.dotClass} ring-2 ring-surface-container-low`}
        />
      )}
    </div>
  );
};
