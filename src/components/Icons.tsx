/** 内联 SVG 图标，避免引入额外图标库依赖。 */

interface IconProps {
  size?: number;
  className?: string;
}

function svgProps(size: number, className?: string) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    className,
    "aria-hidden": true as const,
    focusable: "false" as const,
  };
}

export function PlayIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)} fill="currentColor">
      <path d="M7.5 4.8a1 1 0 0 1 1.52-.85l10.2 6.35a1 1 0 0 1 0 1.7l-10.2 6.35a1 1 0 0 1-1.52-.85V4.8Z" />
    </svg>
  );
}

export function PauseIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)} fill="currentColor">
      <rect x="6" y="4.5" width="4.2" height="15" rx="1.2" />
      <rect x="13.8" y="4.5" width="4.2" height="15" rx="1.2" />
    </svg>
  );
}

export function PrevIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)} fill="currentColor">
      <rect x="5" y="5" width="2.2" height="14" rx="1" />
      <path d="M18.5 5.6a1 1 0 0 0-1.55-.83l-8.1 5.5a1 1 0 0 0 0 1.66l8.1 5.5a1 1 0 0 0 1.55-.83V5.6Z" />
    </svg>
  );
}

export function NextIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)} fill="currentColor">
      <rect x="16.8" y="5" width="2.2" height="14" rx="1" />
      <path d="M5.5 5.6a1 1 0 0 1 1.55-.83l8.1 5.5a1 1 0 0 1 0 1.66l-8.1 5.5a1 1 0 0 1-1.55-.83V5.6Z" />
    </svg>
  );
}

/** 逆时针箭头 + "15"，表示回退 15 秒 */
export function Back15Icon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <text x="12" y="15.5" textAnchor="middle" fontSize="8.4" fontWeight="700" fill="currentColor" stroke="none" fontFamily="system-ui, sans-serif">
        15
      </text>
    </svg>
  );
}

/** 顺时针箭头 + "15"，表示前进 15 秒 */
export function Forward15Icon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <g transform="translate(24 0) scale(-1 1)">
        <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
        <path d="M3 3v5h5" />
      </g>
      <text x="12" y="15.5" textAnchor="middle" fontSize="8.4" fontWeight="700" fill="currentColor" stroke="none" fontFamily="system-ui, sans-serif">
        15
      </text>
    </svg>
  );
}

export function SettingsIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3.1" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.9 19.3a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.7 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.08A1.7 1.7 0 0 0 10.17 3V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.08c.26.63.86 1.06 1.56 1.03H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1.03Z" />
    </svg>
  );
}

/** 日出图标：品牌标识 */
export function SunriseIcon({ size = 28, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v3" />
      <path d="M5.2 9.2 7 11" />
      <path d="M18.8 9.2 17 11" />
      <path d="M3 16h18" />
      <path d="M7.5 16a4.5 4.5 0 0 1 9 0" />
      <path d="M6 19.5h12" />
    </svg>
  );
}

export function RefreshIcon({ size = 16, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 11a8 8 0 0 0-14.9-3.9L4 9" />
      <path d="M4 4.5V9h4.5" />
      <path d="M4 13a8 8 0 0 0 14.9 3.9L20 15" />
      <path d="M20 19.5V15h-4.5" />
    </svg>
  );
}

export function HeadphoneIcon({ size = 16, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
      <rect x="3" y="14" width="4.5" height="6.5" rx="1.6" />
      <rect x="16.5" y="14" width="4.5" height="6.5" rx="1.6" />
    </svg>
  );
}

export function ArrowLeftIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 5l-7 7 7 7" />
    </svg>
  );
}

export function CheckIcon({ size = 16, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 12.5 9.5 17.5 19.5 6.5" />
    </svg>
  );
}