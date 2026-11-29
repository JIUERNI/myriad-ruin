import { useCallback, useEffect, useRef, useState } from 'react';
import { getCurrentStageScale } from '../components/stageScale';
import { prefersReducedMotion } from './tokens';

/**
 * Exact spring-damping drag parameters ported from Myriad_Ruin:
 * - src/ui/cards/card.gd (_process, _update_drag, _update_home)
 * - src/ui/interaction/card_drag_controller.gd (drag_threshold = 6.0)
 */
export interface SpringDragConfig {
  dragScale: number;
  followStiffness: number;
  tiltPerSpeed: number;
  maxTilt: number;
  rotateStiffness: number;
  scaleStiffness: number;
  bounce: number;
  squashPerSpeed: number;
  maxSquash: number;
  settleSpeed: number;
  pointerDecay: number;
  maxFollowSpeed: number;
  maxPointerSpeed: number;
  maxRotation: number;
  dragThreshold: number;
  hoverLift: number;
  selectedLift: number;
}

export const SPRING_DRAG_DEFAULTS: SpringDragConfig = {
  dragScale: 1.06,
  followStiffness: 320.0,
  tiltPerSpeed: 0.00018,
  maxTilt: 0.2,
  rotateStiffness: 160.0,
  scaleStiffness: 240.0,
  bounce: 0.0,
  squashPerSpeed: 0.00014,
  maxSquash: 0.045,
  settleSpeed: 18.0,
  pointerDecay: 9.0,
  maxFollowSpeed: 6000.0,
  maxPointerSpeed: 3000.0,
  maxRotation: 0.5,
  dragThreshold: 6.0,
  hoverLift: 6.0,
  selectedLift: 14.0,
};

export interface SpringPose {
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max);
}

function limitVec(x: number, y: number, maxLen: number): [number, number] {
  const len = Math.hypot(x, y);
  if (len <= maxLen || len === 0) return [x, y];
  const s = maxLen / len;
  return [x * s, y * s];
}

function dampingFor(stiffness: number, bounce: number): number {
  const dampingRatio = clamp(1.0 - bounce, 0.1, 1.0);
  return 2.0 * dampingRatio * Math.sqrt(Math.max(stiffness, 1.0));
}

/**
 * Pure 2nd-order spring-damping card physics state machine (translation relative to card's rest origin).
 */
export class SpringCardPhysics {
  readonly cfg: SpringDragConfig;

  x = 0;
  y = 0;
  rotation = 0;
  scaleX = 1;
  scaleY = 1;

  private targetX = 0;
  private targetY = 0;
  private followVx = 0;
  private followVy = 0;
  private pointerVx = 0;
  private pointerVy = 0;
  private rotationV = 0;
  private scaleV = 0;
  private currentScale = 1;

  dragging = false;
  hovered = false;
  selected = false;

  constructor(config: Partial<SpringDragConfig> = {}) {
    this.cfg = { ...SPRING_DRAG_DEFAULTS, ...config };
  }

  beginDrag(): void {
    this.dragging = true;
    this.followVx = 0;
    this.followVy = 0;
    this.rotationV = 0;
    this.scaleV = 0;
    this.currentScale = this.scaleX;
  }

  setDragOffset(dx: number, dy: number): void {
    this.targetX = dx;
    this.targetY = dy;
  }

  setPointerVelocity(vx: number, vy: number): void {
    const [cx, cy] = limitVec(vx, vy, this.cfg.maxPointerSpeed);
    this.pointerVx = cx;
    this.pointerVy = cy;
  }

  endDrag(): void {
    this.dragging = false;
    this.targetX = 0;
    this.targetY = 0;
    this.pointerVx = 0;
    this.pointerVy = 0;
  }

  /** Step physics by delta seconds. Returns true if pose is still actively moving. */
  step(rawDelta: number, reducedMotion = false): boolean {
    const delta = Math.min(Math.max(rawDelta, 0.001), 0.05);
    const lift = this.selected ? this.cfg.selectedLift : this.hovered ? this.cfg.hoverLift : 0;

    if (reducedMotion) {
      if (this.dragging) {
        this.x = this.targetX;
        this.y = this.targetY;
        this.rotation = 0;
        this.scaleX = this.cfg.dragScale;
        this.scaleY = this.cfg.dragScale;
      } else {
        this.x = 0;
        this.y = -lift;
        this.rotation = 0;
        this.scaleX = 1;
        this.scaleY = 1;
      }
      return this.dragging;
    }

    const decayW = 1.0 - Math.exp(-this.cfg.pointerDecay * delta);
    this.pointerVx += (0 - this.pointerVx) * decayW;
    this.pointerVy += (0 - this.pointerVy) * decayW;

    if (this.dragging) {
      const followDamp = dampingFor(this.cfg.followStiffness, this.cfg.bounce);
      const rotateDamp = dampingFor(this.cfg.rotateStiffness, this.cfg.bounce);
      const scaleDamp = dampingFor(this.cfg.scaleStiffness, this.cfg.bounce);

      const ox = this.targetX - this.x;
      const oy = this.targetY - this.y;
      this.followVx += (ox * this.cfg.followStiffness - this.followVx * followDamp) * delta;
      this.followVy += (oy * this.cfg.followStiffness - this.followVy * followDamp) * delta;
      [this.followVx, this.followVy] = limitVec(this.followVx, this.followVy, this.cfg.maxFollowSpeed);
      this.x += this.followVx * delta;
      this.y += this.followVy * delta;

      const targetTilt = clamp(this.pointerVx * this.cfg.tiltPerSpeed, -this.cfg.maxTilt, this.cfg.maxTilt);
      this.rotationV += ((targetTilt - this.rotation) * this.cfg.rotateStiffness - this.rotationV * rotateDamp) * delta;
      this.rotation = clamp(this.rotation + this.rotationV * delta, -this.cfg.maxRotation, this.cfg.maxRotation);

      this.scaleV += ((this.cfg.dragScale - this.currentScale) * this.cfg.scaleStiffness - this.scaleV * scaleDamp) * delta;
      this.currentScale = clamp(this.currentScale + this.scaleV * delta, 0.5, 2.0);
      const squash = clamp(Math.hypot(this.followVx, this.followVy) * this.cfg.squashPerSpeed, 0, this.cfg.maxSquash);
      this.scaleX = this.currentScale * (1.0 + squash);
      this.scaleY = this.currentScale * (1.0 - squash);
      return true;
    }

    // Settle back to rest/hover/selected pose
    const weight = 1.0 - Math.exp(-this.cfg.settleSpeed * delta);
    const homeY = -lift;
    this.x += (0 - this.x) * weight;
    this.y += (homeY - this.y) * weight;
    this.rotation += (0 - this.rotation) * weight;
    this.scaleX += (1 - this.scaleX) * weight;
    this.scaleY += (1 - this.scaleY) * weight;
    this.currentScale = this.scaleX;

    const settled =
      Math.abs(this.x) < 0.08 &&
      Math.abs(this.y - homeY) < 0.08 &&
      Math.abs(this.rotation) < 0.001 &&
      Math.abs(this.scaleX - 1) < 0.001 &&
      Math.abs(this.scaleY - 1) < 0.001;

    if (settled) {
      this.x = 0;
      this.y = homeY;
      this.rotation = 0;
      this.scaleX = 1;
      this.scaleY = 1;
      return false;
    }
    return true;
  }

  getPose(): SpringPose {
    return {
      x: this.x,
      y: this.y,
      rotation: this.rotation,
      scaleX: this.scaleX,
      scaleY: this.scaleY,
    };
  }
}

export interface DragPoint {
  clientX: number;
  clientY: number;
}

export interface UseSpringDragOptions {
  disabled?: boolean;
  selected?: boolean;
  config?: Partial<SpringDragConfig>;
  onTap?: () => void;
  onDragStart?: (point: DragPoint) => void;
  onDragMove?: (point: DragPoint) => void;
  onDragEnd?: (point: DragPoint) => void;
  onDragCancel?: () => void;
}

export interface UseSpringDragResult {
  ref: React.RefObject<HTMLDivElement | null>;
  isDragging: boolean;
  handlers: {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
    onPointerEnter: () => void;
    onPointerLeave: () => void;
  };
}

/**
 * React hook driving a card element with Godot-faithful 2nd-order spring drag physics.
 * Distinguishes tap vs drag via `dragThreshold` (6px), supports ESC & blur cancellation.
 */
export function useSpringDrag(options: UseSpringDragOptions = {}): UseSpringDragResult {
  const { disabled = false, selected = false, config, onTap, onDragStart, onDragMove, onDragEnd, onDragCancel } =
    options;

  const ref = useRef<HTMLDivElement | null>(null);
  const physicsRef = useRef<SpringCardPhysics>(new SpringCardPhysics(config));
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const [isDragging, setIsDragging] = useState(false);

  const callbacksRef = useRef({ onTap, onDragStart, onDragMove, onDragEnd, onDragCancel });
  callbacksRef.current = { onTap, onDragStart, onDragMove, onDragEnd, onDragCancel };

  const applyTransform = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const p = physicsRef.current.getPose();
    el.style.transform = `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, 0) rotate(${p.rotation.toFixed(4)}rad) scale(${p.scaleX.toFixed(4)}, ${p.scaleY.toFixed(4)})`;
  }, []);

  const ensureLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    lastTimeRef.current = performance.now();
    const tick = (now: number) => {
      const dt = (now - lastTimeRef.current) / 1000;
      lastTimeRef.current = now;
      const active = physicsRef.current.step(dt, prefersReducedMotion());
      applyTransform();
      if (active) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [applyTransform]);

  useEffect(() => {
    physicsRef.current.selected = selected;
    ensureLoop();
  }, [selected, ensureLoop]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const onPointerEnter = useCallback(() => {
    if (disabled) return;
    physicsRef.current.hovered = true;
    ensureLoop();
  }, [disabled, ensureLoop]);

  const onPointerLeave = useCallback(() => {
    physicsRef.current.hovered = false;
    ensureLoop();
  }, [ensureLoop]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (disabled || e.button !== 0) return;
      const el = ref.current;
      if (!el) return;

      const startX = e.clientX;
      const startY = e.clientY;
      let prevX = startX;
      let prevY = startY;
      let prevTime = performance.now();
      let startedDrag = false;
      const threshold = physicsRef.current.cfg.dragThreshold;

      const cleanup = () => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
        window.removeEventListener('pointercancel', handleCancel);
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('blur', handleCancel);
      };

      const handleMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        const now = performance.now();
        const dt = Math.max((now - prevTime) / 1000, 0.004);

        if (!startedDrag && Math.hypot(dx, dy) > threshold) {
          startedDrag = true;
          physicsRef.current.beginDrag();
          setIsDragging(true);
          ensureLoop();
          callbacksRef.current.onDragStart?.({ clientX: ev.clientX, clientY: ev.clientY });
        }

        if (startedDrag) {
          const stageScale = getCurrentStageScale();
          const vx = (ev.clientX - prevX) / dt / stageScale;
          const vy = (ev.clientY - prevY) / dt / stageScale;
          physicsRef.current.setDragOffset(dx / stageScale, dy / stageScale);
          physicsRef.current.setPointerVelocity(vx, vy);
          callbacksRef.current.onDragMove?.({ clientX: ev.clientX, clientY: ev.clientY });
        }

        prevX = ev.clientX;
        prevY = ev.clientY;
        prevTime = now;
      };

      const handleUp = (ev: PointerEvent) => {
        cleanup();
        if (startedDrag) {
          physicsRef.current.endDrag();
          setIsDragging(false);
          ensureLoop();
          callbacksRef.current.onDragEnd?.({ clientX: ev.clientX, clientY: ev.clientY });
        } else {
          callbacksRef.current.onTap?.();
        }
      };

      const handleCancel = () => {
        cleanup();
        if (startedDrag) {
          physicsRef.current.endDrag();
          setIsDragging(false);
          ensureLoop();
          callbacksRef.current.onDragCancel?.();
        }
      };

      const handleKeyDown = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape') {
          handleCancel();
        }
      };

      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', handleUp);
      window.addEventListener('pointercancel', handleCancel);
      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('blur', handleCancel);
    },
    [disabled, ensureLoop],
  );

  return {
    ref,
    isDragging,
    handlers: {
      onPointerDown,
      onPointerEnter,
      onPointerLeave,
    },
  };
}
