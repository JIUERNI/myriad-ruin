import React, { useCallback, useEffect, useState } from 'react';
import { prefersReducedMotion } from '../motion';
import { Panel, type PanelMaterial } from './Panel';
import { Seal } from './Seal';

export interface NarrativeStreamProps {
  lines: string[];
  speaker?: string;
  speakerSeal?: string;
  meta?: string;
  material?: PanelMaterial;
  /** Milliseconds per character (ignored if prefers-reduced-motion) */
  charDelayMs?: number;
  /** Change to restart reveal from scratch */
  streamKey?: string | number;
  onComplete?: () => void;
  actions?: React.ReactNode;
  className?: string;
}

/**
 * 叙事对话 / 卷宗文本流：逐字墨迹显现，点击文本区可即刻补全，支持暗绢/绢纸双材质。
 */
export const NarrativeStream: React.FC<NarrativeStreamProps> = ({
  lines,
  speaker,
  speakerSeal,
  meta,
  material = 'paper',
  charDelayMs = 24,
  streamKey,
  onComplete,
  actions,
  className,
}) => {
  const joined = lines.join('\n');
  const totalChars = joined.length;
  const [visibleChars, setVisibleChars] = useState<number>(() =>
    prefersReducedMotion() ? totalChars : 0,
  );

  const isDone = visibleChars >= totalChars;

  useEffect(() => {
    if (prefersReducedMotion()) {
      setVisibleChars(totalChars);
      return;
    }
    setVisibleChars(0);
  }, [joined, streamKey, totalChars]);

  useEffect(() => {
    if (visibleChars >= totalChars) {
      onComplete?.();
      return;
    }
    const timer = window.setTimeout(() => {
      setVisibleChars((c) => Math.min(totalChars, c + 1));
    }, Math.max(8, charDelayMs));
    return () => window.clearTimeout(timer);
  }, [visibleChars, totalChars, charDelayMs, onComplete]);

  const revealAll = useCallback(() => {
    if (!isDone) {
      setVisibleChars(totalChars);
    }
  }, [isDone, totalChars]);

  // Split revealed substring back into paragraphs
  let remaining = visibleChars;
  const renderedLines = lines.map((line, idx) => {
    if (remaining <= 0) return { idx, text: '', active: false };
    const take = Math.min(line.length, remaining);
    remaining -= take + 1; // +1 for newline separator
    const isActiveLine = !isDone && remaining <= 0;
    return { idx, text: line.slice(0, take), active: isActiveLine };
  });

  return (
    <Panel
      material={material}
      variant={material === 'paper' ? 'sheet' : 'modal'}
      className={className}
    >
      <div className="fs-narrative">
        {speaker || meta ? (
          <div className="fs-narrative__speaker">
            {speakerSeal ? <Seal text={speakerSeal} size="xs" /> : null}
            {speaker ? <span className="fs-narrative__speaker-name">{speaker}</span> : null}
            {meta ? <span className="fs-narrative__meta">{meta}</span> : null}
          </div>
        ) : null}

        <div
          className="fs-narrative__lines"
          onClick={revealAll}
          role="button"
          tabIndex={0}
          aria-label={isDone ? '叙事文本已全部显示' : '点击立即显示全文'}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              revealAll();
            }
          }}
        >
          {renderedLines.map((entry) =>
            entry.text || entry.active ? (
              <p key={entry.idx} className="fs-narrative__line">
                {entry.text}
                {entry.active ? <span className="fs-narrative__cursor" aria-hidden="true" /> : null}
              </p>
            ) : null,
          )}
        </div>

        <div className="fs-narrative__actions">
          <span className="fs-mono" style={{ fontSize: '0.7rem', opacity: 0.56 }}>
            {isDone ? '卷宗已毕' : '点击墨迹处可速览全文'}
          </span>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>{actions}</div>
        </div>
      </div>
    </Panel>
  );
};
