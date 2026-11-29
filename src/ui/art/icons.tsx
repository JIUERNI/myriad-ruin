import React, { useEffect } from 'react';
import type { IconName } from './iconNames';

const SPRITE_HOST_ID = 'fs-global-icon-sprite-host';

const SPRITE_DEFS_MARKUP = `<svg aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden" xmlns="http://www.w3.org/2000/svg"><defs>
<symbol id="fs-icon-money" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="12" cy="12" r="2.6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M6 9v6M18 9v6" fill="none" stroke="currentColor" stroke-width="1.4"/></symbol>
<symbol id="fs-icon-reason" viewBox="0 0 24 24"><path d="M9 5h6M10 5l-2 4v9h8V9l-2-4M8 18h8M12 10v5" fill="none" stroke="currentColor" stroke-width="1.4"/></symbol>
<symbol id="fs-icon-exposure" viewBox="0 0 24 24"><path d="M2.5 12S6.5 6.5 12 6.5 21.5 12 21.5 12 17.5 17.5 12 17.5 2.5 12 2.5 12z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/></symbol>
<symbol id="fs-icon-pollution" viewBox="0 0 24 24"><path d="M12 4C9 9 6.5 11.8 6.5 15a5.5 5.5 0 0 0 11 0C17.5 11.8 15 9 12 4z" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="11" cy="15.5" r="1.4" fill="currentColor"/></symbol>
<symbol id="fs-icon-might" viewBox="0 0 24 24"><path d="M6 20V4M6 5h11l-2.5 4L17 13H6" fill="none" stroke="currentColor" stroke-width="1.4"/></symbol>
<symbol id="fs-icon-clue" viewBox="0 0 24 24"><path d="M6 4h9l3 3v13H6V4zM15 4v3h3M9 11h6M9 15h4" fill="none" stroke="currentColor" stroke-width="1.4"/></symbol>
<symbol id="fs-icon-dark-card" viewBox="0 0 24 24"><rect x="6" y="3.5" width="12" height="17" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="12" cy="10" r="2.2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9.5 16.5h5" fill="none" stroke="currentColor" stroke-width="1.4"/></symbol>
<symbol id="fs-icon-lock" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 11V7a4 4 0 0 1 8 0v4" fill="none" stroke="currentColor" stroke-width="1.6"/></symbol>
<symbol id="fs-icon-box" viewBox="0 0 24 24"><path d="M4 9l8-4 8 4-8 4-8-4zM4 9v6l8 4 8-4V9" fill="none" stroke="currentColor" stroke-width="1.4"/></symbol>
<symbol id="fs-icon-person" viewBox="0 0 24 24"><circle cx="12" cy="9" r="4" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M5 20c1.5-4 12.5-4 14 0" fill="none" stroke="currentColor" stroke-width="1.4"/></symbol>
<symbol id="fs-icon-book" viewBox="0 0 56 48"><path d="M6 10 Q17 7 28 11 Q39 7 50 10 V38 Q39 35 28 39 Q17 35 6 38 Z" fill="none" stroke="currentColor" stroke-width="2.2"/><line x1="28" y1="11" x2="28" y2="39" stroke="currentColor" stroke-width="1.8"/><path d="M11 16 H23 M11 21 H23 M11 26 H23 M11 31 H21" stroke="currentColor" stroke-width="1.4" opacity="0.7"/></symbol>
<symbol id="fs-icon-brush" viewBox="0 0 48 48"><line x1="38" y1="10" x2="18" y2="30" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M18 30 C13 32 10 36 9 39 C13 38 17 36 19 32 Z" fill="currentColor"/></symbol>
<symbol id="fs-icon-seal" viewBox="0 0 48 48"><rect x="3" y="3" width="42" height="42" fill="#A63B2A" stroke="#7A2619" stroke-width="2"/><rect x="7" y="7" width="34" height="34" fill="none" stroke="#E6DFD3" stroke-width="1.6"/><path d="M14 14 H22 V21 H14 Z M26 14 H34 M30 14 V22 M14 27 H22 M18 27 V35 M26 27 H34 V35 H26 Z" fill="none" stroke="#E6DFD3" stroke-width="2.1" stroke-linecap="square"/></symbol>
<symbol id="fs-icon-vortex" viewBox="0 0 44 50"><path d="M6 4 H38 V40 L32 46 H6 Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M32 46 V40 H38" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="22" cy="25" r="8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-dasharray="18 6"/><circle cx="22" cy="25" r="3.5" fill="currentColor"/></symbol>
<symbol id="fs-icon-archway" viewBox="0 0 76 48"><path d="M12 18 Q26 16 30 8 H46 Q50 16 64 18 L56 23 H20 Z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 25 H22 V29 H8 Z M54 25 H72 L68 29 H54 Z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M16 29 V45 M26 23 V45 M50 23 V45 M60 29 V45 M26 28 H50" stroke="currentColor" stroke-width="2"/><rect x="35" y="29" width="6" height="6" fill="#A63B2A"/></symbol>
<symbol id="fs-icon-pointer" viewBox="0 0 36 36"><polygon points="8,6 30,18 19,21 15,31" fill="#A63B2A" stroke="currentColor" stroke-width="1.6" stroke-linejoin="miter"/></symbol>
<symbol id="fs-icon-lantern" viewBox="0 0 46 52"><path d="M18 9 H28 M23 5 V9" stroke="currentColor" stroke-width="2"/><rect x="12" y="11" width="22" height="28" fill="none" stroke="currentColor" stroke-width="2"/><path d="M18 11 Q15 25 18 39 M28 11 Q31 25 28 39" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.65"/><path d="M18 39 H28 M23 39 V48" stroke="currentColor" stroke-width="2"/></symbol>
<symbol id="fs-icon-warning" viewBox="0 0 24 24"><polygon points="12,3 22,20 2,20" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="12" y1="9" x2="12" y2="14.5" stroke="currentColor" stroke-width="1.6"/><rect x="11" y="16.5" width="2" height="2" fill="currentColor"/></symbol>
<symbol id="fs-icon-diamond" viewBox="0 0 24 10"><path d="M2 5 H9 L12 2 L15 5 L12 8 L9 5 M15 5 H22" fill="none" stroke="currentColor" stroke-width="1.1"/></symbol>
<symbol id="fs-icon-corner-fret" viewBox="0 0 40 40"><path d="M6 34 V6 H34 M12 34 V12 H34 M6 18 H18 V6" fill="none" stroke="currentColor" stroke-width="1.3"/></symbol>
<symbol id="fs-icon-corner-cloud" viewBox="0 0 110 84"><path d="M16 74 V14 H98 M22 70 V20 H90" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="16" y="14" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="20" y="18" width="6" height="6" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M30 22 C38 22 38 30 30 30 C24 30 24 38 24 46 M34 18 C46 18 52 24 62 18" fill="none" stroke="currentColor" stroke-width="1.4"/></symbol>
<symbol id="fs-icon-check" viewBox="0 0 24 24"><polyline points="5,13 10,18 19,6" fill="none" stroke="currentColor" stroke-width="2"/></symbol>
<symbol id="fs-icon-close" viewBox="0 0 24 24"><path d="M6 6 L18 18 M18 6 L6 18" fill="none" stroke="currentColor" stroke-width="1.8"/></symbol>
</defs></svg>`;

function ensureGlobalSpriteSheet(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('fs-icon-money') || document.getElementById(SPRITE_HOST_ID)) return;
  const host = document.createElement('div');
  host.id = SPRITE_HOST_ID;
  host.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  host.innerHTML = SPRITE_DEFS_MARKUP;
  document.body.prepend(host);
}

/**
 * 全局 SVG Symbol Sprite Sheet（挂载于应用根节点一次即可，所有 <Icon> 通过 <use> 复用）
 * 完全内联，100% 兼容 file:// 离线协议。
 */
export const IconSpriteSheet: React.FC = () => (
  <svg
    aria-hidden="true"
    style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      {/* 7 枚核心资源细线图标 */}
      <symbol id="fs-icon-money" viewBox="0 0 24 24">
        <rect x="3" y="6" width="18" height="12" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="12" cy="12" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <path d="M6 9v6M18 9v6" fill="none" stroke="currentColor" strokeWidth="1.4" />
      </symbol>

      <symbol id="fs-icon-reason" viewBox="0 0 24 24">
        <path
          d="M9 5h6M10 5l-2 4v9h8V9l-2-4M8 18h8M12 10v5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
        />
      </symbol>

      <symbol id="fs-icon-exposure" viewBox="0 0 24 24">
        <path
          d="M2.5 12S6.5 6.5 12 6.5 21.5 12 21.5 12 17.5 17.5 12 17.5 2.5 12 2.5 12z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <circle cx="12" cy="12" r="2.6" fill="currentColor" />
      </symbol>

      <symbol id="fs-icon-pollution" viewBox="0 0 24 24">
        <path
          d="M12 4C9 9 6.5 11.8 6.5 15a5.5 5.5 0 0 0 11 0C17.5 11.8 15 9 12 4z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
        />
        <circle cx="11" cy="15.5" r="1.4" fill="currentColor" />
      </symbol>

      <symbol id="fs-icon-might" viewBox="0 0 24 24">
        <path
          d="M6 20V4M6 5h11l-2.5 4L17 13H6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
        />
      </symbol>

      <symbol id="fs-icon-clue" viewBox="0 0 24 24">
        <path
          d="M6 4h9l3 3v13H6V4zM15 4v3h3M9 11h6M9 15h4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
        />
      </symbol>

      <symbol id="fs-icon-dark-card" viewBox="0 0 24 24">
        <rect x="6" y="3.5" width="12" height="17" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="12" cy="10" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <path d="M9.5 16.5h5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      </symbol>

      {/* 系统与列表图标 */}
      <symbol id="fs-icon-lock" viewBox="0 0 24 24">
        <rect x="5" y="11" width="14" height="10" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" fill="none" stroke="currentColor" strokeWidth="1.6" />
      </symbol>

      <symbol id="fs-icon-box" viewBox="0 0 24 24">
        <path
          d="M4 9l8-4 8 4-8 4-8-4zM4 9v6l8 4 8-4V9"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
        />
      </symbol>

      <symbol id="fs-icon-person" viewBox="0 0 24 24">
        <circle cx="12" cy="9" r="4" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <path d="M5 20c1.5-4 12.5-4 14 0" fill="none" stroke="currentColor" strokeWidth="1.4" />
      </symbol>

      {/* 古风散件精灵 */}
      <symbol id="fs-icon-book" viewBox="0 0 56 48">
        <path
          d="M6 10 Q17 7 28 11 Q39 7 50 10 V38 Q39 35 28 39 Q17 35 6 38 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        />
        <line x1="28" y1="11" x2="28" y2="39" stroke="currentColor" strokeWidth="1.8" />
        <path d="M11 16 H23 M11 21 H23 M11 26 H23 M11 31 H21" stroke="currentColor" strokeWidth="1.4" opacity="0.7" />
      </symbol>

      <symbol id="fs-icon-brush" viewBox="0 0 48 48">
        <line x1="38" y1="10" x2="18" y2="30" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M18 30 C13 32 10 36 9 39 C13 38 17 36 19 32 Z" fill="currentColor" />
      </symbol>

      <symbol id="fs-icon-seal" viewBox="0 0 48 48">
        <rect x="3" y="3" width="42" height="42" fill="#A63B2A" stroke="#7A2619" strokeWidth="2" />
        <rect x="7" y="7" width="34" height="34" fill="none" stroke="#E6DFD3" strokeWidth="1.6" />
        <path
          d="M14 14 H22 V21 H14 Z M26 14 H34 M30 14 V22 M14 27 H22 M18 27 V35 M26 27 H34 V35 H26 Z"
          fill="none"
          stroke="#E6DFD3"
          strokeWidth="2.1"
          strokeLinecap="square"
        />
      </symbol>

      <symbol id="fs-icon-vortex" viewBox="0 0 44 50">
        <path d="M6 4 H38 V40 L32 46 H6 Z" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M32 46 V40 H38" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="22" cy="25" r="8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeDasharray="18 6" />
        <circle cx="22" cy="25" r="3.5" fill="currentColor" />
      </symbol>

      <symbol id="fs-icon-archway" viewBox="0 0 76 48">
        <path
          d="M12 18 Q26 16 30 8 H46 Q50 16 64 18 L56 23 H20 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path d="M4 25 H22 V29 H8 Z M54 25 H72 L68 29 H54 Z" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M16 29 V45 M26 23 V45 M50 23 V45 M60 29 V45 M26 28 H50" stroke="currentColor" strokeWidth="2" />
        <rect x="35" y="29" width="6" height="6" fill="#A63B2A" />
      </symbol>

      <symbol id="fs-icon-pointer" viewBox="0 0 36 36">
        <polygon points="8,6 30,18 19,21 15,31" fill="#A63B2A" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="miter" />
      </symbol>

      <symbol id="fs-icon-lantern" viewBox="0 0 46 52">
        <path d="M18 9 H28 M23 5 V9" stroke="currentColor" strokeWidth="2" />
        <rect x="12" y="11" width="22" height="28" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M18 11 Q15 25 18 39 M28 11 Q31 25 28 39" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
        <path d="M18 39 H28 M23 39 V48" stroke="currentColor" strokeWidth="2" />
      </symbol>

      <symbol id="fs-icon-warning" viewBox="0 0 24 24">
        <polygon points="12,3 22,20 2,20" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <line x1="12" y1="9" x2="12" y2="14.5" stroke="currentColor" strokeWidth="1.6" />
        <rect x="11" y="16.5" width="2" height="2" fill="currentColor" />
      </symbol>

      {/* 装饰纹样与基础符号 */}
      <symbol id="fs-icon-diamond" viewBox="0 0 24 10">
        <path d="M2 5 H9 L12 2 L15 5 L12 8 L9 5 M15 5 H22" fill="none" stroke="currentColor" strokeWidth="1.1" />
      </symbol>

      <symbol id="fs-icon-corner-fret" viewBox="0 0 40 40">
        <path d="M6 34 V6 H34 M12 34 V12 H34 M6 18 H18 V6" fill="none" stroke="currentColor" strokeWidth="1.3" />
      </symbol>

      <symbol id="fs-icon-corner-cloud" viewBox="0 0 110 84">
        <path d="M16 74 V14 H98 M22 70 V20 H90" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <rect x="16" y="14" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <rect x="20" y="18" width="6" height="6" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <path
          d="M30 22 C38 22 38 30 30 30 C24 30 24 38 24 46 M34 18 C46 18 52 24 62 18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
        />
      </symbol>

      <symbol id="fs-icon-check" viewBox="0 0 24 24">
        <polyline points="5,13 10,18 19,6" fill="none" stroke="currentColor" strokeWidth="2" />
      </symbol>

      <symbol id="fs-icon-close" viewBox="0 0 24 24">
        <path d="M6 6 L18 18 M18 6 L6 18" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </symbol>
    </defs>
  </svg>
);

export interface IconProps {
  name: IconName;
  size?: number;
  width?: number;
  height?: number;
  className?: string;
  color?: string;
  label?: string;
}

export const Icon: React.FC<IconProps> = ({
  name,
  size = 20,
  width,
  height,
  className,
  color,
  label,
}) => {
  useEffect(() => {
    ensureGlobalSpriteSheet();
  }, []);

  return (
    <svg
      width={width ?? size}
      height={height ?? size}
      className={className}
      style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0, color }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <use href={`#fs-icon-${name}`} />
    </svg>
  );
};
