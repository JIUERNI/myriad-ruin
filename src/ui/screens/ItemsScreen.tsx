import React from 'react';
import { t } from '../../i18n';

export interface ItemEntryDTO {
  instanceId: string;
  title: string;
  description: string;
  effectText?: string;
  /** 是否真的能「使用」（信物只能计分） */
  usable?: boolean;
}

/** 道具：竖排可用道具，点「使用」直接结算。 */
export const ItemsScreen: React.FC<{
  items: ItemEntryDTO[];
  onIntent: (intent: { type: 'use_item'; itemId: string } | { type: 'close_overlay' }) => void;
}> = ({ items, onIntent }) => (
  <div className="fs-items-stage">
    <aside className="fs-items-rail">
      <span>{t('道具')}</span>
    </aside>
    <div className="fs-items-list">
      <p className="fs-items-hint">
        {t('可用器物：点「使用」立刻结算，不占行动牌。')}
        <br />
        {t('所有器物在发动「非攻」时每件计 5 分——攒着也算数。')}
        {items.length > 0 ? (
          <>
            <br />
            <strong>
              {t('当前手牌：%d 件 = %d 分', items.length, items.length * 5)}
            </strong>
          </>
        ) : null}
      </p>
      {items.length === 0 ? (
        <div className="fs-items-empty">{t('手里还没有可用的道具。')}</div>
      ) : (
        items.map((item) => (
          <div key={item.instanceId} className="fs-items-row">
            <div className="fs-items-text">
              <span className="fs-items-name">{item.title}</span>
              <span className="fs-items-desc">{item.description}</span>
              {item.effectText ? <span className="fs-items-effect">{item.effectText}</span> : null}
            </div>
            <button
              type="button"
              className="fs-items-use"
              disabled={item.usable === false}
              title={item.usable === false ? t('这件只能计分，不能使用') : undefined}
              onClick={() => {
                if (item.usable === false) return;
                onIntent({ type: 'use_item', itemId: item.instanceId });
              }}
            >
              {item.usable === false ? t('计分') : t('使用')}
            </button>
          </div>
        ))
      )}
      <button type="button" className="fs-items-back" onClick={() => onIntent({ type: 'close_overlay' })}>
        {t('返回')}
      </button>
    </div>
  </div>
);

ItemsScreen.displayName = 'ItemsScreen';
