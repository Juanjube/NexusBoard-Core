import React from 'react';
import { motion, HTMLMotionProps } from 'motion/react';

export interface CardProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  variant?: 'default' | 'interactive' | 'elevated';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}

const PADDING_MAP = {
  none: '',
  sm: 'p-3',
  md: 'p-4 sm:p-5',
  lg: 'p-5 sm:p-6',
};

const VARIANT_MAP = {
  default: 'bg-surface-container-low border border-outline-variant/30',
  interactive:
    'bg-surface-container-low border border-outline-variant/30 hover:border-primary/45 hover:bg-surface-container transition-colors cursor-pointer',
  elevated:
    'bg-surface-container border border-outline-variant/40 shadow-lg',
};

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  (
    { variant = 'default', padding = 'md', className = '', children, ...rest },
    ref
  ) => {
    const isInteractive = variant === 'interactive';

    return (
      <motion.div
        ref={ref}
        whileHover={isInteractive ? { y: -2 } : undefined}
        whileTap={isInteractive ? { scale: 0.99 } : undefined}
        transition={{ duration: 0.16 }}
        className={`rounded-xl ${VARIANT_MAP[variant]} ${PADDING_MAP[padding]} ${className}`}
        {...rest}
      >
        {children}
      </motion.div>
    );
  }
);

Card.displayName = 'Card';
