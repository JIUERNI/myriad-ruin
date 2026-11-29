import React from 'react';
import { Icon, type IconName } from '../art';

export type PaperListRowState = 'available' | 'used' | 'selected' | 'warning' | 'empty';

export interface PaperListItem {
  id: string;
  title: string;
  subtitle?: string;
  statusText?: string;
  state?: PaperListRowState;
  icon?: IconName;
  iconShape?: 'square' | 'round';
}

export interface PaperListProps {
  items: PaperListItem[];
  selectedId?: string;
  onSelect?: (item: PaperListItem) => void;
  className?: string;
}

export const PaperList: React.FC<PaperListProps> = ({ items, selectedId, onSelect, className }) => (
  <div data-material="paper" className={`fs-list${className ? ` ${className}` : ''}`} role="list">
    {items.map((item) => {
      const state: PaperListRowState =
        item.state ?? (selectedId && item.id === selectedId ? 'selected' : 'available');
      const isSelected = state === 'selected' || (selectedId !== undefined && item.id === selectedId);
      const isEmpty = state === 'empty';

      const rowClasses = [
        'fs-list__row',
        state === 'used' ? 'is-used' : '',
        isSelected ? 'is-selected' : '',
        state === 'warning' ? 'is-warning' : '',
        isEmpty ? 'is-empty' : '',
      ]
        .filter(Boolean)
        .join(' ');

      if (isEmpty) {
        return (
          <div key={item.id} className={rowClasses} role="listitem">
            {item.title}
          </div>
        );
      }

      return (
        <div
          key={item.id}
          role="listitem"
          tabIndex={onSelect ? 0 : undefined}
          className={rowClasses}
          onClick={() => onSelect?.(item)}
          onKeyDown={(e) => {
            if (onSelect && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              onSelect(item);
            }
          }}
        >
          <div className="fs-list__left">
            {state === 'warning' ? (
              <span className="fs-list__warn-dot" aria-hidden="true" />
            ) : item.icon ? (
              <div
                className={`fs-list__icon${item.iconShape === 'round' ? ' fs-list__icon--round' : ''}`}
                aria-hidden="true"
              >
                <Icon name={item.icon} size={20} />
              </div>
            ) : null}

            <div>
              <div className="fs-list__title">{item.title}</div>
              {item.subtitle ? <div className="fs-list__sub">{item.subtitle}</div> : null}
            </div>
          </div>

          {item.statusText ? <span className="fs-list__status">{item.statusText}</span> : null}
        </div>
      );
    })}
  </div>
);
