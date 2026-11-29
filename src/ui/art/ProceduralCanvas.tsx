import React, { useEffect, useRef } from 'react';
import { getSafeDpr, renderCachedToCanvas, type CanvasDrawer } from './prng';

export interface ProceduralCanvasProps {
  cacheKey: string;
  width: number;
  height: number;
  draw: CanvasDrawer;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
  title?: string;
}

/**
 * DPR-aware, offscreen-cached procedural Canvas 2D component.
 * Renders deterministically once per cacheKey+geometry+dpr and blits instantaneously.
 */
export const ProceduralCanvas: React.FC<ProceduralCanvasProps> = ({
  cacheKey,
  width,
  height,
  draw,
  className,
  style,
  onClick,
  title,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    renderCachedToCanvas(el, cacheKey, width, height, draw, getSafeDpr());
  }, [cacheKey, width, height, draw]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ display: 'block', ...style }}
      onClick={onClick}
      title={title}
    />
  );
};
