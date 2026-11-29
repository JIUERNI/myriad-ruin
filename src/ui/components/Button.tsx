import React from 'react';

export type ButtonVariant = 'default' | 'wide' | 'small' | 'text' | 'danger' | 'paper';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  active?: boolean;
  visualState?: 'idle' | 'hover' | 'pressed';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'default', active = false, visualState = 'idle', className, children, type = 'button', ...rest }, ref) => {
    const classes = [
      'fs-btn',
      variant !== 'default' ? `fs-btn--${variant}` : '',
      active ? 'is-active' : '',
      visualState === 'hover' ? 'is-hover' : '',
      visualState === 'pressed' ? 'is-pressed' : '',
      className ?? '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <button ref={ref} type={type} className={classes} {...rest}>
        {children}
      </button>
    );
  },
);

Button.displayName = 'Button';
