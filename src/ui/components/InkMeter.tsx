import React, { useEffect, useRef } from 'react';
import { t } from '../../i18n';
import { Icon, type IconName } from '../art';
import { animateExposureSpike, useRollingNumber } from '../motion';

export type InkMeterPreset = 'reason' | 'erosion' | 'exposure' | 'momentum' | 'custom';
export type InkMeterTone = 'silk' | 'azurite' | 'ochre' | 'danger';

interface PresetSpec {
  label: string;
  max: number;
  segments?: number;
  tone: InkMeterTone;
  icon: IconName;
  ticks?: number[];
  dangerAt?: (value: number, max: number) => boolean;
}

const PRESETS: Record<Exclude<InkMeterPreset, 'custom'>, PresetSpec> = {
  reason: {
    label: '理智',
    max: 10,
    segments: 10,
    tone: 'azurite',
    icon: 'reason',
    dangerAt: (v) => v <= 3,
  },
  erosion: {
    label: '侵蚀',
    max: 5,
    segments: 5,
    tone: 'danger',
    icon: 'pollution',
    dangerAt: (v) => v >= 3,
  },
  exposure: {
    label: '暴露',
    max: 90,
    tone: 'danger',
    icon: 'exposure',
    ticks: [30, 60],
    dangerAt: (v, max) => v >= max * 0.65,
  },
  momentum: {
    label: '势',
    max: 100,
    tone: 'ochre',
    icon: 'might',
    ticks: [25, 50, 75],
  },
};

export interface InkMeterProps {
  preset?: InkMeterPreset;
  label?: string;
  value: number;
  max?: number;
  segments?: number;
  tone?: InkMeterTone;
  icon?: IconName;
  ticks?: number[];
  pulseOnIncrease?: boolean;
  className?: string;
}

/**
 * 墨色刻度压力槽（理智 0–10 / 侵蚀 0–5 / 暴露 0–90 / 势 0–100）
 * 严格 0px 直角 1px 细框，小上限使用分段刻格，大上限使用刻度连续墨条。
 */
export const InkMeter: React.FC<InkMeterProps> = ({
  preset = 'custom',
  label,
  value,
  max,
  segments,
  tone,
  icon,
  ticks,
  pulseOnIncrease,
  className,
}) => {
  const spec = preset !== 'custom' ? PRESETS[preset] : undefined;
  const resolvedLabel = t(label ?? spec?.label ?? '数值');
  const resolvedMax = Math.max(1, max ?? spec?.max ?? 100);
  const clamped = Math.min(Math.max(value, 0), resolvedMax);
  const resolvedSegments = segments ?? spec?.segments;
  const resolvedIcon = icon ?? spec?.icon;
  const resolvedTicks = ticks ?? spec?.ticks ?? [];

  const isDangerState = spec?.dangerAt ? spec.dangerAt(clamped, resolvedMax) : false;
  const resolvedTone: InkMeterTone = tone ?? (isDangerState ? 'danger' : spec?.tone ?? 'silk');

  const meterRef = useRef<HTMLDivElement | null>(null);
  const prevRef = useRef(clamped);
  const rolled = useRollingNumber(clamped);

  useEffect(() => {
    const shouldPulse = pulseOnIncrease ?? (preset === 'exposure' || preset === 'erosion');
    if (shouldPulse && clamped > prevRef.current) {
      animateExposureSpike(meterRef.current);
    }
    prevRef.current = clamped;
  }, [clamped, pulseOnIncrease, preset]);

  const pct = (clamped / resolvedMax) * 100;

  return (
    <div
      ref={meterRef}
      className={`fs-meter fs-meter--${resolvedTone}${className ? ` ${className}` : ''}`}
      role="meter"
      aria-label={resolvedLabel}
      aria-valuemin={0}
      aria-valuemax={resolvedMax}
      aria-valuenow={clamped}
    >
      <div className="fs-meter__head">
        <span className="fs-meter__label">
          {resolvedIcon ? <Icon name={resolvedIcon} size={14} /> : null}
          <span>{resolvedLabel}</span>
        </span>
        <span className="fs-meter__value fs-num">
          {rolled} / {resolvedMax}
        </span>
      </div>

      <div className="fs-meter__track">
        {resolvedSegments && resolvedSegments > 0 ? (
          Array.from({ length: resolvedSegments }, (_, idx) => (
            <span
              key={idx}
              className={`fs-meter__segment${idx < clamped ? ' is-filled' : ''}`}
            />
          ))
        ) : (
          <>
            <div className="fs-meter__fill" style={{ width: `${pct}%` }} />
            {resolvedTicks.map((tick) => (
              <span
                key={tick}
                className="fs-meter__tick"
                style={{ left: `${(tick / resolvedMax) * 100}%` }}
                aria-hidden="true"
              />
            ))}
          </>
        )}
      </div>
    </div>
  );
};
