import React, { useEffect, useState } from 'react';
import { t, td } from '../../i18n';
import { CompassBackdrop, Icon } from '../art';
import {
  computeCheckSuccessRate,
  FretFrame,
  PaperScrollModal,
  Seal,
} from '../components';
import type { MonthEventOptionDTO, MonthEventViewDTO, ScreenProps } from './types';

const OPTION_KIND_LABELS: Record<MonthEventOptionDTO['kind'], string> = {
  accept: '承接',
  reject: '回绝',
  check: '检定',
  dark: '暗线',
};

/**
 * 9. MonthEventScreen（月末事件与公式检定页）：
 * 极淡古舆罗盘暗底 + 居中折痕宣纸卷宗（纯文字叙事，无程序化插画）+ 回纹选项条与内联检定率
 */
export const MonthEventScreen: React.FC<ScreenProps<MonthEventViewDTO>> = ({ view, onIntent }) => {
  const firstEnabledId =
    view.options.find((o) => o.enabled)?.id ?? view.options[0]?.id ?? '';
  const [selectedOptId, setSelectedOptId] = useState<string>(firstEnabledId);

  useEffect(() => {
    setSelectedOptId(firstEnabledId);
  }, [view.eventId, firstEnabledId]);

  const selectedOpt = view.options.find((o) => o.id === selectedOptId) ?? view.options[0];
  const selectedRate =
    selectedOpt?.kind === 'check' &&
    selectedOpt.attrValue !== undefined &&
    selectedOpt.difficulty !== undefined
      ? computeCheckSuccessRate(selectedOpt.attrValue, selectedOpt.difficulty)
      : null;

  return (
    <div className="fs-gm-stage">
      <CompassBackdrop opacity={0.85} />
      <div className="fs-stage-scrim" />

      <div className="fs-stage-center">
        <PaperScrollModal
          width={960}
          maxHeight={812}
          kicker={`${td(view.kicker)} · ${t('第')} ${view.month} ${t('月')} · ${t('待决事件')} ${view.eventIndex}/${view.eventTotal}`}
          title={view.title}
          headerRight={<Seal text="变" size="sm" variant="cinnabar" seed={view.eventId} />}
          footer={
            <>
              <span
                className="fs-mono"
                style={{ fontSize: '0.76rem', color: 'rgba(26, 25, 24, 0.68)' }}
              >
                {selectedOpt &&
                selectedRate !== null &&
                selectedOpt.attrName &&
                selectedOpt.attrValue !== undefined &&
                selectedOpt.difficulty !== undefined
                  ? `${t('公式：')}50% + (${selectedOpt.attrName} ${selectedOpt.attrValue} − ${t('难度')} ${selectedOpt.difficulty}) × 10% = ${selectedRate}%`
                  : t('请择一应对之策并落印确认')}
              </span>

              {selectedOpt ? (
                <FretFrame
                  as="button"
                  tone="accent"
                  interactive={selectedOpt.enabled}
                  active={selectedOpt.enabled}
                  disabled={!selectedOpt.enabled}
                  cornerSize={10}
                  className="fs-fret-btn fs-fret-btn--sm fs-fret-btn--accent"
                  style={{ height: 42, minWidth: 210 }}
                  onClick={() =>
                    onIntent({
                      type: 'event_response',
                      eventId: view.eventId,
                      responseId: selectedOpt.id,
                    })
                  }
                >
                  <span className="fs-fret-btn__inner">
                    {selectedRate !== null
                      ? `执行检定 · ${selectedRate}%`
                      : `${t('确认执行 · ')}${selectedOpt.label}`}
                  </span>
                </FretFrame>
              ) : null}
            </>
          }
        >
          {/* 纯文字宋体叙事区 */}
          <div className="fs-evt-prose">
            {view.lines.map((line, i) => (
              <p key={i} className="fs-evt-line">
                {line}
              </p>
            ))}
          </div>

          <div className="fs-evt-help">
            <p>{t('这是本月发生的事。下面每条是「你怎么应对」，选项上写着它的代价或收益。')}</p>
            <p>{t('挑一条，点右下按钮结算；检定项会先掷骰，成败已在选项右上标出概率。不选则按「回绝」处理。')}</p>
          </div>

          <div className="fs-evt-divider">
            <Icon name="diamond" width={18} height={8} />
            <span>{t('应对之策')}</span>
            <Icon name="diamond" width={18} height={8} />
          </div>

          {/* 干净回纹选项条 */}
          <div className="fs-evt-options">
            {view.options.map((opt) => {
              const isSelected = selectedOpt?.id === opt.id;
              const rate =
                opt.kind === 'check' &&
                opt.attrValue !== undefined &&
                opt.difficulty !== undefined
                  ? computeCheckSuccessRate(opt.attrValue, opt.difficulty)
                  : null;
              const isRisky = rate !== null && rate < 45;

              return (
                <FretFrame
                  key={opt.id}
                  as="button"
                  tone="paper"
                  interactive={opt.enabled}
                  active={isSelected}
                  disabled={!opt.enabled}
                  cornerSize={10}
                  className="fs-evt-opt"
                  onClick={() => setSelectedOptId(opt.id)}
                >
                  <div className="fs-evt-opt__inner">
                    <div style={{ flex: 1 }}>
                      <div className="fs-evt-opt__title">{opt.label}</div>
                      <div className="fs-evt-opt__desc">
                        {opt.enabled ? opt.desc : (opt.disabledReason ?? t('当前不可选'))}
                      </div>
                    </div>

                    {rate !== null && opt.attrName !== undefined && opt.attrValue !== undefined && opt.difficulty !== undefined ? (
                      <div className="fs-evt-opt__check">
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                          <span className="fs-evt-opt__formula">
                            {opt.attrName} {opt.attrValue} · {t('难度')} {opt.difficulty}
                          </span>
                          <span className={`fs-evt-opt__rate${isRisky ? ' is-risky' : ''}`}>
                            {rate}%
                          </span>
                        </div>
                        <div className="fs-evt-opt__bar">
                          <div
                            className={`fs-evt-opt__bar-fill${isRisky ? ' is-risky' : ''}`}
                            style={{ width: `${rate}%` }}
                          />
                        </div>
                      </div>
                    ) : (
                      <span className="fs-evt-opt__tag">
                        {t(OPTION_KIND_LABELS[opt.kind] ?? '应对')}
                      </span>
                    )}
                  </div>
                </FretFrame>
              );
            })}
          </div>
        </PaperScrollModal>
      </div>
    </div>
  );
};
