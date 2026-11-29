import React from 'react';
import { Seal } from './Seal';
import type { ToastItem } from './useToast';

export interface ToastStackProps {
  items: ToastItem[];
  onDismiss?: (id: number) => void;
}

export const ToastStack: React.FC<ToastStackProps> = ({ items, onDismiss }) => {
  if (items.length === 0) return null;
  return (
    <div className="fs-toast-stack" role="status" aria-live="polite">
      {items.map((item) => (
        <div
          key={item.id}
          className="fs-toast"
          onClick={() => onDismiss?.(item.id)}
          style={
            item.tone === 'danger'
              ? { background: 'var(--fs-vermilion)', color: 'var(--fs-silk-light)' }
              : undefined
          }
        >
          <Seal
            text={item.tone === 'danger' ? '警' : '录'}
            size="xs"
            variant={item.tone === 'danger' ? 'outline' : 'solid'}
          />
          <span>{item.message}</span>
        </div>
      ))}
    </div>
  );
};
