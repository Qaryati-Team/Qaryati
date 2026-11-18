import type { ComponentProps, ReactNode } from 'react';

type TextFieldProps = Omit<ComponentProps<'input'>, 'className'> & {
  id: string;
  label: string;
  error?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
};

export function TextField({
  id,
  label,
  error,
  leading,
  trailing,
  ...input
}: TextFieldProps) {
  return (
    <div className="grid grid-cols-1 gap-2">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <div className="field-frame" data-invalid={error ? true : undefined}>
        {leading && (
          <span className="field-icon" aria-hidden="true">
            {leading}
          </span>
        )}
        <input
          {...input}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={
            [input['aria-describedby'], error && `${id}-error`]
              .filter(Boolean)
              .join(' ') || undefined
          }
          className="field-input"
        />
        {trailing}
      </div>
      <div aria-live="polite" className="empty:sr-only">
        {error && (
          <p id={`${id}-error`} className="field-error">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
