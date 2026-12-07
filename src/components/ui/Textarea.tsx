import React, { useId } from 'react';

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, hint, id, className = '', rows = 3, ...rest }, ref) => {
    const generatedId = useId();
    const textareaId = id || generatedId;
    const errorId = error ? `${textareaId}-error` : undefined;

    return (
      <div className="flex flex-col gap-1.5 w-full">
        {label && (
          <label
            htmlFor={textareaId}
            className="font-label-sm text-label-sm uppercase text-on-surface-variant font-semibold tracking-wider"
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className={`w-full bg-surface-container-lowest text-on-surface placeholder:text-outline rounded-lg border px-3 py-2.5 text-[13.5px] transition-colors outline-none focus:ring-2 focus:ring-primary/35 ${
            error
              ? 'border-danger focus:border-danger'
              : 'border-outline-variant/50 focus:border-primary'
          } ${className}`}
          {...rest}
        />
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

Textarea.displayName = 'Textarea';
