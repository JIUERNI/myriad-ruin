/**
 * 繁生千相核心检定公式：clamp(50 + (属性 - 难度) * 10, 5, 95)
 */
export function computeCheckSuccessRate(attrValue: number, difficulty: number): number {
  const raw = 50 + (attrValue - difficulty) * 10;
  return Math.min(95, Math.max(5, Math.round(raw)));
}
