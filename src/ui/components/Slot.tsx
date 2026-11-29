import React from 'react';
import { Icon } from '../art';

export type SlotState = 'empty' | 'hover-place' | 'filled' | 'locked';
export type SlotDropState = 'none' | 'valid' | 'invalid';

export interface SlotProps {
  slotId?: string;
  state: SlotState;
  dropState?: SlotDropState;
  title: string;
  prompt?: string;
  pillText?: string;
  onClick?: () => void;
  className?: string;
}

export const Slot = React.forwardRef<HTMLDivElement, SlotProps>(
  ({ slotId, state, dropState = 'none', title, prompt, pillText = 'PLACE', onClick, className }, ref) => {
    const isInteractive = state !== 'locked' && Boolean(onClick);

    const classes = [
      'fs-slot',
      `fs-slot--${state}`,
      dropState === 'valid' ? 'is-drop-valid' : '',
      dropState === 'invalid' ? 'is-drop-invalid' : '',
      className ?? '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <div
        ref={ref}
        data-drop-slot={slotId}
        role={isInteractive ? 'button' : undefined}
        tabIndex={isInteractive ? 0 : undefined}
        aria-disabled={state === 'locked' || undefined}
        className={classes}
        onClick={isInteractive ? onClick : undefined}
        onKeyDown={
          isInteractive
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onClick?.();
                }
              }
            : undefined
        }
      >
        {state === 'locked' ? (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="fs-slot__mini-paper" style={{ opacity: 0.7 }} aria-hidden="true" />
              <div className="fs-slot__meta">
                <span className="fs-slot__title">{title}</span>
                {prompt ? <span className="fs-slot__prompt">{prompt}</span> : null}
              </div>
            </div>
            <Icon name="lock" size={16} />
          </>
        ) : (
          <>
            <div className="fs-slot__meta">
              <span className="fs-slot__title">{title}</span>
              {prompt ? <span className="fs-slot__prompt">{prompt}</span> : null}
            </div>
            {state === 'empty' ? <span className="fs-slot__pill">{pillText}</span> : null}
            {state === 'filled' ? <div className="fs-slot__mini-paper" aria-hidden="true" /> : null}
          </>
        )}
      </div>
    );
  },
);

Slot.displayName = 'Slot';
