import React, { useId } from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: string;
  rightSlot?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, leftIcon, rightSlot, id, className = '', ...rest }, ref) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    const errorId = error ? `${inputId}-error` : undefined;

    return (
      <div className="flex flex-col gap-1.5 w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="font-label-sm text-label-sm uppercase text-on-surface-variant font-semibold tracking-wider"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center w-full">
          {leftIcon && (
            <span
              className="material-symbols-outlined absolute left-3 text-outline text-[18px] pointer-events-none"
              aria-hidden="true"
            >
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={error ? true : undefined}
            aria-describedby={errorId}
            className={`w-full min-h-[44px] sm:min-h-[40px] bg-surface-container-lowest text-on-surface placeholder:text-outline rounded-lg border transition-colors outline-none text-[13.5px] focus:ring-2 focus:ring-primary/35 ${
              error
                ? 'border-danger focus:border-danger'
                : 'border-outline-variant/50 focus:border-primary'
            } ${leftIcon ? 'pl-9' : 'px-3'} ${rightSlot ? 'pr-10' : 'pr-3'} py-2 ${className}`}
            {...rest}
          />
          {rightSlot && (
            <div className="absolute right-2 flex items-center">{rightSlot}</div>
          )}
        </div>
        {error ? (
          <p id={errorId} className="text-xs text-danger font-medium">
            {error}
          </p>
        ) : (
          hint && <p className="text-xs text-outline">{hint}</p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
