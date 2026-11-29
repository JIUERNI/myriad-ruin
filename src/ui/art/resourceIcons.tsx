/**
 * 7 枚 40×40 资源图标（细线，暴露为朱红眼）。
 * 来源：`fansheng_style.html` 的 resIcons 数组（2026-11-28 搬过来，改成按 size 缩放）。
 */

export type ResourceIconName =
  | 'money'
  | 'reason'
  | 'exposure'
  | 'pollution'
  | 'might'
  | 'clue'
  | 'dark';

const PATHS: Record<ResourceIconName, { stroke: string; body: React.ReactNode }> = {
  money: {
    stroke: '#D9D2C5',
    body: (
      <>
        <rect x="3" y="6" width="18" height="12" />
        <circle cx="12" cy="12" r="2.6" />
        <path d="M6 9v6M18 9v6" />
      </>
    ),
  },
  reason: {
    stroke: '#D9D2C5',
    body: <path d="M9 5h6M10 5l-2 4v9h8V9l-2-4M8 18h8M12 10v5" />,
  },
  exposure: {
    stroke: '#A63B2A',
    body: (
      <>
        <path d="M2.5 12S6.5 6.5 12 6.5 21.5 12 21.5 12 17.5 17.5 12 17.5 2.5 12 2.5 12z" />
        <circle cx="12" cy="12" r="2.6" fill="#A63B2A" />
      </>
    ),
  },
  pollution: {
    stroke: '#D9D2C5',
    body: (
      <>
        <path d="M12 4C9 9 6.5 11.8 6.5 15a5.5 5.5 0 0 0 11 0C17.5 11.8 15 9 12 4z" />
        <circle cx="11" cy="15.5" r="1.4" fill="#D9D2C5" />
      </>
    ),
  },
  might: {
    stroke: '#D9D2C5',
    body: <path d="M6 20V4M6 5h11l-2.5 4L17 13H6" />,
  },
  clue: {
    stroke: '#D9D2C5',
    body: (
      <>
        <path d="M6 4h9l3 3v13H6V4z" />
        <path d="M15 4v3h3M9 11h6M9 15h4" />
      </>
    ),
  },
  dark: {
    stroke: '#D9D2C5',
    body: (
      <>
        <rect x="6" y="3.5" width="12" height="17" />
        <circle cx="12" cy="10" r="2.2" />
        <path d="M9.5 16.5h5" />
      </>
    ),
  },
};

export const ResourceIcon: React.FC<{
  name: ResourceIconName;
  size?: number;
  title?: string;
  className?: string;
}> = ({ name, size = 24, title, className }) => {
  const icon = PATHS[name];
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={icon.stroke}
      strokeWidth={name === 'exposure' ? 1.4 : 1.3}
      role={title ? 'img' : 'presentation'}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title>{title}</title> : null}
      {icon.body}
    </svg>
  );
};

/** 分区标题用的菱形分隔（也来自样张）。 */
export const DiamondRule: React.FC<{ width?: number }> = ({ width = 20 }) => (
  <svg width={width} height={8} viewBox="0 0 16 8" fill="none" stroke="#D9D2C5" strokeWidth="1" aria-hidden="true">
    <polygon points="8,1 13,4 8,7 3,4" />
  </svg>
);
