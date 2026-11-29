import React, { useCallback, useEffect, useRef } from 'react';
import { ProceduralCanvas, renderCinnabarSeal, type SeedInput } from '../art';
import { animateSealStamp } from '../motion';

export type SealSize = 'xs' | 'sm' | 'md' | 'lg';
export type SealVariant = 'solid' | 'outline' | 'cinnabar';

const SEAL_PX: Record<SealSize, number> = {
  xs: 20,
  sm: 28,
  md: 40,
  lg: 56,
};

export interface SealProps {
  text?: string;
  size?: SealSize;
  variant?: SealVariant;
  seed?: SeedInput;
  /** Change this value to replay the stamp slam animation */
  stampKey?: number | string;
  className?: string;
}

export const Seal: React.FC<SealProps> = ({
  text = '繁',
  size = 'sm',
  variant = 'solid',
  seed = 'seal',
  stampKey,
  className,
}) => {
  const hostRef = useRef<HTMLSpanElement | null>(null);
  const firstMountRef = useRef(true);

  useEffect(() => {
    if (firstMountRef.current) {
      firstMountRef.current = false;
      return;
    }
    if (stampKey !== undefined) {
      animateSealStamp(hostRef.current);
    }
  }, [stampKey]);

  const px = SEAL_PX[size];
  const drawCinnabar = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      renderCinnabarSeal(ctx, w, h, { text, seed, style: 'baiwen', distress: 0.46 });
    },
    [text, seed],
  );

  if (variant === 'cinnabar') {
    return (
      <span
        ref={hostRef}
        className={className}
        style={{ display: 'inline-block', width: px, height: px, flexShrink: 0 }}
        aria-label={text}
      >
        <ProceduralCanvas
          cacheKey={`cinnabar-seal-${text}-${String(seed)}`}
          width={px}
          height={px}
          draw={drawCinnabar}
          style={{ width: px, height: px }}
        />
      </span>
    );
  }

  const chars = Array.from(text);
  const content =
    chars.length === 4 ? (
      <>
        {chars[0]}
        {chars[1]}
        <br />
        {chars[2]}
        {chars[3]}
      </>
    ) : (
      text
    );

  return (
    <span
      ref={hostRef}
      className={`fs-seal fs-seal--${size}${variant === 'outline' ? ' fs-seal--outline' : ''}${className ? ` ${className}` : ''}`}
      aria-label={text}
    >
      {content}
    </span>
  );
};
