import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  animateCardDeal,
  animateDeckShuffle,
  animateStageFeedback,
  useSpringDrag,
  type DragPoint,
} from '../motion';
import { PaperCard, type PaperCardProps } from './PaperCard';

export interface HandCardData extends Omit<PaperCardProps, 'visualState' | 'onClick'> {
  id: string;
}

export interface HandFanProps {
  cards: HandCardData[];
  selectedId?: string | null;
  /** Low-profile dock mode along bottom stage edge; hover lifts full card smoothly */
  docked?: boolean;
  onSelectCard?: (cardId: string) => void;
  /** Called while dragging over a `[data-drop-slot]` element (or null when leaving) */
  onHoverSlot?: (slotId: string | null, card: HandCardData) => void;
  /** Called when dropped onto a `[data-drop-slot]` element */
  onDropOnSlot?: (slotId: string, card: HandCardData) => void;
  /** Increment to trigger deal entrance animation */
  dealTrigger?: number;
  /** Increment to trigger deck shuffle animation */
  shuffleTrigger?: number;
  className?: string;
}

function findSlotUnderPoint(point: DragPoint): string | null {
  if (typeof document === 'undefined' || typeof document.elementsFromPoint !== 'function') {
    return null;
  }
  const hits = document.elementsFromPoint(point.clientX, point.clientY);
  for (const el of hits) {
    const slotEl = el.closest?.('[data-drop-slot]') as HTMLElement | null;
    if (slotEl?.dataset.dropSlot) {
      return slotEl.dataset.dropSlot;
    }
  }
  return null;
}

interface FanCardItemProps {
  card: HandCardData;
  index: number;
  total: number;
  selected: boolean;
  docked: boolean;
  hoveredIndex: number | null;
  onHoverChange: (index: number | null) => void;
  registerNode: (id: string, el: HTMLDivElement | null) => void;
  onSelect: () => void;
  onHoverSlot?: (slotId: string | null, card: HandCardData) => void;
  onDropOnSlot?: (slotId: string, card: HandCardData) => void;
}

const FanCardItem: React.FC<FanCardItemProps> = ({
  card,
  index,
  total,
  selected,
  docked,
  hoveredIndex,
  onHoverChange,
  registerNode,
  onSelect,
  onHoverSlot,
  onDropOnSlot,
}) => {
  const { id, ...cardProps } = card;
  const lastHoveredSlotRef = useRef<string | null>(null);
  const isHovered = hoveredIndex === index;

  const { ref, isDragging, handlers } = useSpringDrag({
    selected,
    onTap: () => {
      animateStageFeedback(ref.current, 'select');
      onSelect();
    },
    onDragStart: () => {
      onHoverChange(null);
    },
    onDragMove: (pt) => {
      const slotId = findSlotUnderPoint(pt);
      if (slotId !== lastHoveredSlotRef.current) {
        lastHoveredSlotRef.current = slotId;
        onHoverSlot?.(slotId, card);
      }
    },
    onDragEnd: (pt) => {
      const slotId = findSlotUnderPoint(pt);
      if (lastHoveredSlotRef.current !== null) {
        lastHoveredSlotRef.current = null;
        onHoverSlot?.(null, card);
      }
      if (slotId) {
        onDropOnSlot?.(slotId, card);
      }
    },
    onDragCancel: () => {
      if (lastHoveredSlotRef.current !== null) {
        lastHoveredSlotRef.current = null;
        onHoverSlot?.(null, card);
      }
    },
  });

  useEffect(() => {
    registerNode(id, ref.current);
    return () => registerNode(id, null);
  }, [id, registerNode, ref]);

  const mid = (total - 1) / 2;
  const offset = index - mid;
  const fanDeg = total > 1 ? offset * Math.min(4.2, 18 / total) : 0;
  const arcY = Math.abs(offset) * Math.abs(offset) * 3.2;

  // 悬停时：当前卡抬升 + 放大至 1.18 + 展平为 0deg，左右邻卡轻轻避让以确保文字完整可读
  let neighborSpreadX = 0;
  if (hoveredIndex !== null && !isHovered) {
    const dist = index - hoveredIndex;
    if (Math.abs(dist) === 1) neighborSpreadX = dist * 22;
    else if (Math.abs(dist) === 2) neighborSpreadX = Math.sign(dist) * 10;
  }

  const hoverLiftY = docked ? -22 : -44;
  const hoverScale = docked ? 1.14 : 1.18;
  const restDockY = docked ? arcY + 108 : arcY;

  const itemTransform = isDragging
    ? docked
      ? `translate3d(0, ${hoverLiftY}px, 0)`
      : undefined
    : isHovered
      ? `translate3d(0, ${hoverLiftY}px, 0) rotate(0deg) scale(${hoverScale})`
      : `translate3d(${neighborSpreadX}px, ${restDockY.toFixed(1)}px, 0) rotate(${fanDeg.toFixed(2)}deg)`;

  return (
    <div
      className={`fs-hand__item${isHovered && !isDragging ? ' is-hovered' : ''}${isDragging ? ' is-dragging' : ''}`}
      style={{
        marginLeft: index === 0 ? 0 : total > 5 ? -36 : -18,
        zIndex: isDragging ? 400 : isHovered ? 65 : selected ? 30 : 10 + index,
        transform: itemTransform,
      }}
      onPointerEnter={() => {
        if (!isDragging) onHoverChange(index);
      }}
      onPointerLeave={() => {
        if (hoveredIndex === index) onHoverChange(null);
      }}
    >
      <div className="fs-hand__breathe" style={{ animationDelay: `${(index * 0.55).toFixed(2)}s` }}>
        <div
          ref={ref}
          {...handlers}
          style={{
            touchAction: 'none',
            cursor: isDragging ? 'grabbing' : 'grab',
          }}
        >
          <PaperCard {...cardProps} visualState={selected ? 'selected' : 'default'} />
        </div>
      </div>
    </div>
  );
};

/**
 * 手牌扇形区：柔和弧度排布 + hover 抬起放大展平 + 邻卡微让 + Godot 二阶弹簧阻尼拖拽。
 */
export const HandFan: React.FC<HandFanProps> = ({
  cards,
  selectedId,
  docked = false,
  onSelectCard,
  onHoverSlot,
  onDropOnSlot,
  dealTrigger = 0,
  shuffleTrigger = 0,
  className,
}) => {
  const nodesRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const firstDealRef = useRef(true);
  const firstShuffleRef = useRef(true);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const registerNode = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) nodesRef.current.set(id, el);
    else nodesRef.current.delete(id);
  }, []);

  useEffect(() => {
    if (firstDealRef.current) {
      firstDealRef.current = false;
      return;
    }
    cards.forEach((c, idx) => {
      animateCardDeal(nodesRef.current.get(c.id), idx);
    });
  }, [dealTrigger, cards]);

  useEffect(() => {
    if (firstShuffleRef.current) {
      firstShuffleRef.current = false;
      return;
    }
    const els = cards.map((c) => nodesRef.current.get(c.id));
    animateDeckShuffle(els);
  }, [shuffleTrigger, cards]);

  return (
    <div
      className={`fs-hand${docked ? ' fs-hand--docked' : ''}${className ? ` ${className}` : ''}`}
      aria-label="手牌区"
    >
      <div className="fs-hand__tray">
        {cards.map((card, index) => (
          <FanCardItem
            key={card.id}
            card={card}
            index={index}
            total={cards.length}
            selected={selectedId === card.id}
            docked={docked}
            hoveredIndex={hoveredIndex}
            onHoverChange={setHoveredIndex}
            registerNode={registerNode}
            onSelect={() => onSelectCard?.(card.id)}
            onHoverSlot={onHoverSlot}
            onDropOnSlot={onDropOnSlot}
          />
        ))}
      </div>
    </div>
  );
};
