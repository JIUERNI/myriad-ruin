import React, { useEffect, useState } from 'react';
import {
  computeStageScale,
  setCurrentStageScale,
  STAGE_LOGICAL_HEIGHT,
  STAGE_LOGICAL_WIDTH,
} from './stageScale';

export interface StageViewportProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * 16:9 固定逻辑舞台容器（1600 × 900）：
 * 根据窗口尺寸等比缩放居中，外围深墨 #0D0D0E 信箱留边，根治长宽比失调与错位。
 */
export const StageViewport: React.FC<StageViewportProps> = ({ children, className }) => {
  const [scale, setScale] = useState<number>(() => {
    if (typeof window === 'undefined') return 1;
    const s = computeStageScale(window.innerWidth, window.innerHeight);
    setCurrentStageScale(s);
    return s;
  });

  useEffect(() => {
    const update = () => {
      const next = computeStageScale(window.innerWidth, window.innerHeight);
      setCurrentStageScale(next);
      setScale(next);
      document.documentElement.style.setProperty('--fs-stage-scale', String(next));
    };
    update();
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      setCurrentStageScale(1);
    };
  }, []);

  return (
    <div className={`fs-stage-letterbox${className ? ` ${className}` : ''}`}>
      <div
        className="fs-stage-canvas"
        style={{
          width: STAGE_LOGICAL_WIDTH,
          height: STAGE_LOGICAL_HEIGHT,
          transform: `translate(-50%, -50%) scale(${scale})`,
        }}
      >
        {children}
      </div>
    </div>
  );
};
