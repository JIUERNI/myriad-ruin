import React, { useEffect, useRef } from 'react';
import { t } from '../../i18n';
import { Icon, type IconName } from '../art';
import { animateExposureSpike, useRollingNumber } from '../motion';

export interface HudAttribute {
  label: string;
  value: number;
}

export interface HudResource {
  id: string;
  label: string;
  value: number | string;
  icon: IconName;
  danger?: boolean;
}

export interface HudBarProps {
  attributes: HudAttribute[];
  exposure: number;
  exposureMax?: number;
  resources?: HudResource[];
  rightExtra?: React.ReactNode;
  className?: string;
}

const RollingValue: React.FC<{ value: number }> = ({ value }) => {
  const n = useRollingNumber(value);
  return <span className="fs-num">{n}</span>;
};

export const HudBar: React.FC<HudBarProps> = ({
  attributes,
  exposure,
  exposureMax = 90,
  resources,
  rightExtra,
  className,
}) => {
  const barRef = useRef<HTMLDivElement | null>(null);
  const prevExposureRef = useRef<number>(exposure);
  const rolledExposure = useRollingNumber(exposure);

  useEffect(() => {
    if (exposure > prevExposureRef.current) {
      animateExposureSpike(barRef.current);
    }
    prevExposureRef.current = exposure;
  }, [exposure]);

  return (
    <div ref={barRef} className={`fs-hud${className ? ` ${className}` : ''}`}>
      <div className="fs-hud__attrs">
        <span>「</span>
        {attributes.map((attr, idx) => (
          <React.Fragment key={attr.label}>
            {idx > 0 ? <span className="fs-hud__sep">·</span> : null}
            <span>
              {attr.label} <RollingValue value={attr.value} />
            </span>
          </React.Fragment>
        ))}
        <span>」</span>
      </div>

      <div className="fs-hud__right">
        {resources && resources.length > 0 ? (
          <div className="fs-hud__resources">
            {resources.map((res) => (
              <div
                key={res.id}
                className={`fs-hud__res-chip${res.danger ? ' is-danger' : ''}`}
                title={res.label}
              >
                <Icon name={res.icon} size={15} />
                <span>{res.label}</span>
                <strong className="fs-num">{res.value}</strong>
              </div>
            ))}
          </div>
        ) : null}

        <div className="fs-hud__exposure">
          <Icon name="exposure" size={18} />
          <span className="fs-num">
            {t('暴露')} {rolledExposure}/{exposureMax}
          </span>
        </div>

        {rightExtra}
      </div>
    </div>
  );
};
