import React, { useCallback, useEffect, useRef, useState } from 'react';
import { prefersReducedMotion, readDurationMs } from '../motion';
import { Button } from './Button';
import { Panel } from './Panel';
import { Seal } from './Seal';

import { computeCheckSuccessRate } from './checkMath';

export interface CheckResult {
  roll: number; // 1..100
  success: boolean;
  rate: number;
}

export interface CheckPanelProps {
  title?: string;
  attrName: string;
  attrValue: number;
  difficulty: number;
  /** Optional controlled result from domain layer; if omitted, interactive demo roll is available */
  result?: CheckResult | null;
  onExecuteCheck?: () => CheckResult | void;
  className?: string;
}

/**
 * 无骰子公式检定面板：清晰展示 50% + (属性 − 难度) × 10% 成功率刻度条、
 * 悬念指针落位与朱红/墨印结果揭晓。
 */
export const CheckPanel: React.FC<CheckPanelProps> = ({
  title = '举措检定',
  attrName,
  attrValue,
  difficulty,
  result: controlledResult,
  onExecuteCheck,
  className,
}) => {
  const rate = computeCheckSuccessRate(attrValue, difficulty);
  const delta = attrValue - difficulty;

  const [internalResult, setInternalResult] = useState<CheckResult | null>(null);
  const [phase, setPhase] = useState<'idle' | 'sweeping' | 'revealed'>('idle');
  const [needlePct, setNeedlePct] = useState<number>(50);
  const [stampCounter, setStampCounter] = useState(0);
  const timerRef = useRef<number | null>(null);

  const activeResult = controlledResult !== undefined ? controlledResult : internalResult;

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (controlledResult) {
      setNeedlePct(controlledResult.roll);
      setPhase('revealed');
      setStampCounter((c) => c + 1);
    } else if (controlledResult === null) {
      setPhase('idle');
    }
  }, [controlledResult]);

  const handleTrigger = useCallback(() => {
    if (phase === 'sweeping') return;
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);

    const external = onExecuteCheck?.();
    const resolved: CheckResult =
      external ??
      (() => {
        const roll = Math.floor(Math.random() * 100) + 1;
        return { roll, success: roll <= rate, rate };
      })();

    if (prefersReducedMotion()) {
      setInternalResult(resolved);
      setNeedlePct(resolved.roll);
      setPhase('revealed');
      setStampCounter((c) => c + 1);
      return;
    }

    setPhase('sweeping');
    setInternalResult(null);
    setNeedlePct(94);

    // Pause briefly on high edge then sweep to final roll position
    timerRef.current = window.setTimeout(() => {
      setNeedlePct(resolved.roll);
      timerRef.current = window.setTimeout(() => {
        setInternalResult(resolved);
        setPhase('revealed');
        setStampCounter((c) => c + 1);
      }, readDurationMs('ritual'));
    }, 80);
  }, [phase, onExecuteCheck, rate]);

  return (
    <Panel
      material="dark"
      variant="header"
      title={title}
      kicker={`CHECK // 50% + (${attrName} ${attrValue} − 难度 ${difficulty}) × 10%`}
      divider
      className={className}
    >
      <div className="fs-check">
        <div className="fs-check__formula">
          <div className="fs-check__stat">
            <div className="fs-check__stat-label">{attrName}</div>
            <div className="fs-check__stat-val fs-num">{attrValue}</div>
          </div>
          <div className="fs-check__stat">
            <div className="fs-check__stat-label">难度（差值 {delta >= 0 ? `+${delta}` : delta}）</div>
            <div className="fs-check__stat-val fs-num">{difficulty}</div>
          </div>
          <div className="fs-check__stat fs-check__stat--rate">
            <div className="fs-check__stat-label">成算（5%–95%）</div>
            <div className="fs-check__stat-val fs-num" style={{ color: rate < 40 ? 'var(--fs-vermilion)' : 'var(--fs-silk)' }}>
              {rate}%
            </div>
          </div>
        </div>

        {/* 概率刻尺 */}
        <div className="fs-check__bar-wrap" aria-label={`成功率 ${rate}%`}>
          <div className="fs-check__zone-success" style={{ width: `${rate}%` }} />
          <span className="fs-check__zone-label fs-check__zone-label--left">成 {rate}%</span>
          <span className="fs-check__zone-label fs-check__zone-label--right">败 {100 - rate}%</span>
          {phase !== 'idle' ? (
            <div className="fs-check__needle" style={{ left: `${needlePct}%` }} />
          ) : null}
        </div>

        {/* 揭晓区 */}
        <div
          className={`fs-check__verdict${
            phase === 'revealed' && activeResult
              ? activeResult.success
                ? ' is-success'
                : ' is-fail'
              : ''
          }`}
        >
          <div>
            {phase === 'idle' ? (
              <span style={{ opacity: 0.7 }}>落子前可据此权衡成算，亦可用暗牌或器物周旋。</span>
            ) : phase === 'sweeping' ? (
              <span style={{ letterSpacing: '0.12em' }}>正在勘验成败……</span>
            ) : activeResult ? (
              <div>
                <div style={{ fontWeight: 700, letterSpacing: '0.12em' }}>
                  {activeResult.success ? '此事已成 · 未露破绽' : '事有不谐 · 险象暗生'}
                </div>
                <div className="fs-mono" style={{ fontSize: '0.72rem', opacity: 0.65 }}>
                  勘验落点 {activeResult.roll} / 100（门槛 ≤ {activeResult.rate}）
                </div>
              </div>
            ) : null}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {phase === 'revealed' && activeResult ? (
              <Seal
                text={activeResult.success ? '成' : '败'}
                size="sm"
                variant={activeResult.success ? 'outline' : 'solid'}
                stampKey={stampCounter}
              />
            ) : null}
            <Button
              variant="small"
              disabled={phase === 'sweeping'}
              onClick={handleTrigger}
            >
              {phase === 'sweeping' ? '勘验中' : '执行检定'}
            </Button>
          </div>
        </div>
      </div>
    </Panel>
  );
};
