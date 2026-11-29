import React from 'react';

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  vermilion?: boolean;
  disabled?: boolean;
  className?: string;
}

export const Toggle: React.FC<ToggleProps> = ({
  checked,
  onChange,
  label,
  vermilion = false,
  disabled = false,
  className,
}) => {
  const classes = [
    'fs-toggle',
    checked ? 'is-checked' : '',
    vermilion ? 'is-vermilion' : '',
    disabled ? 'is-disabled' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      className={classes}
      onClick={() => {
        if (!disabled) onChange(!checked);
      }}
    >
      <span className="fs-toggle__box" aria-hidden="true">
        <span className="fs-toggle__fill" />
      </span>
      {label ? <span>{label}</span> : null}
    </button>
  );
};
