import React from 'react';
import { t } from '../../i18n';
import { PersonPortrait } from './PersonPortrait';
import type { PersonnelEntryDTO } from '../screens/types';

export interface PersonPanelProps {
  people: PersonnelEntryDTO[];
  /** 打开该人物的人物支线页 */
  onOpen: (personId: string) => void;
  className?: string;
}

function statusText(status: PersonnelEntryDTO['status']): string {
  switch (status) {
    case 'selected':
      return t('已派驻');
    case 'used':
      return t('已动用');
    default:
      return t('可推进');
  }
}

/**
 * 势力页里的「派驻人物」册：
 * 横向名册条（小立绘 + 名字 + 身份 + 状态 + 查看），点一条进人物支线页。
 */
export const PersonPanel: React.FC<PersonPanelProps> = ({ people, onOpen, className }) => {
  if (people.length === 0) {
    return (
      <div className={`fs-person-roster fs-person-roster--empty${className ? ` ${className}` : ''}`}>
        <div className="fs-person-roster__empty">{t('暂无派驻人物 · 可由右栏举措委派入司')}</div>
      </div>
    );
  }

  return (
    <ul className={`fs-person-roster${className ? ` ${className}` : ''}`}>
      {people.map((p) => (
        <li key={p.id} className="fs-person-roster__row">
          <button type="button" className="fs-person-roster__btn" onClick={() => onOpen(p.id)}>
            <span className="fs-person-roster__thumb">
              <PersonPortrait
                cardId={p.portraitCardId}
                faction={p.factionId}
                variant="thumb"
                width={96}
                height={128}
                className="fs-person-roster__portrait"
              />
            </span>
            <span className="fs-person-roster__main">
              <span className="fs-person-roster__name">{p.name}</span>
              <span className="fs-person-roster__role">{p.role}</span>
            </span>
            <span className={`fs-person-roster__status fs-person-roster__status--${p.status}`}>
              {statusText(p.status)}
            </span>
            <span className="fs-person-roster__go" aria-hidden="true">
              {t('查看')}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
};

PersonPanel.displayName = 'PersonPanel';
