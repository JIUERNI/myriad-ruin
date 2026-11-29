export const STAGE_LOGICAL_WIDTH = 1600;
export const STAGE_LOGICAL_HEIGHT = 900;

let currentStageScale = 1;

export function setCurrentStageScale(scale: number): void {
  currentStageScale = scale > 0 ? scale : 1;
}

export function getCurrentStageScale(): number {
  return currentStageScale;
}

export function computeStageScale(vw: number, vh: number): number {
  if (vw <= 0 || vh <= 0) return 1;
  return Math.min(vw / STAGE_LOGICAL_WIDTH, vh / STAGE_LOGICAL_HEIGHT);
}
