/**
 * 界面图标:统一圆头线稿(1.6 描边),颜色跟 currentColor。
 * 底部菜单选中时会变成白色,所以图标只用线,不依赖固定颜色。
 */

interface IconProps {
  className?: string;
}

const stroke = {
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

/** 问答:带小爱心的对话气泡 */
export function ChatIcon({ className }: IconProps) {
  return (
    <svg {...stroke} className={className}>
      <path d="M20.2 11.9c0 3.8-3.6 6.8-8.2 6.8-.8 0-1.6-.1-2.3-.3l-3.4 1.7 1-3c-1.4-1.2-2.3-3-2.3-5.2C5 8.1 8.6 5.1 13.2 5.1s7 3 7 6.8Z" />
      <path
        d="M13.2 12.9c-.9-.9-2.4-2-2.4-3.2 0-.9.7-1.5 1.5-1.5.5 0 .9.3 1.1.6.2-.3.6-.6 1.1-.6.8 0 1.5.6 1.5 1.5 0 1.2-1.5 2.3-2.4 3.2Z"
        fill="currentColor"
        stroke="none"
        opacity="0.85"
      />
    </svg>
  );
}

/** 心路历程:摊开的绘本,夹着一片叶子书签 */
export function JournalIcon({ className }: IconProps) {
  return (
    <svg {...stroke} className={className}>
      <path d="M12 7.4C10.4 6 8.5 5.4 5.8 5.4c-.7 0-1.3.5-1.3 1.2v9.7c0 .7.6 1.2 1.3 1.2 2.7 0 4.6.5 6.2 1.9 1.6-1.4 3.5-1.9 6.2-1.9.7 0 1.3-.5 1.3-1.2V6.6c0-.7-.6-1.2-1.3-1.2-2.7 0-4.6.6-6.2 2Z" />
      <path d="M12 7.4v11.9" />
      <path
        d="M15.6 9.6c1.3-.5 2.5-.4 3.6.2-.4 1.5-1.3 2.4-2.7 2.7-.7-.9-.9-1.9-.9-2.9Z"
        fill="currentColor"
        stroke="none"
        opacity="0.75"
      />
    </svg>
  );
}

/** 我的 */
export function UserIcon({ className }: IconProps) {
  return (
    <svg {...stroke} className={className}>
      <circle cx="12" cy="8.6" r="3.6" />
      <path d="M5.2 19.6c.6-3.2 3.4-5.2 6.8-5.2s6.2 2 6.8 5.2" />
      <path d="M9.6 14.9 12 17l2.4-2.1" />
    </svg>
  );
}

export function ChevronLeftIcon({ className }: IconProps) {
  return (
    <svg {...stroke} strokeWidth={1.9} className={className}>
      <path d="M14.5 5.5 8 12l6.5 6.5" />
    </svg>
  );
}

export function ChevronRightIcon({ className }: IconProps) {
  return (
    <svg {...stroke} strokeWidth={1.9} className={className}>
      <path d="M9.5 5.5 16 12l-6.5 6.5" />
    </svg>
  );
}

/** 发送:向上的箭头 */
export function SendIcon({ className }: IconProps) {
  return (
    <svg {...stroke} strokeWidth={1.9} className={className}>
      <path d="M12 18.5V6.2" />
      <path d="m6.8 11.4 5.2-5.2 5.2 5.2" />
    </svg>
  );
}

/** 导出 */
export function DownloadIcon({ className }: IconProps) {
  return (
    <svg {...stroke} className={className}>
      <path d="M12 4.5v10.2" />
      <path d="m7.9 10.8 4.1 4.1 4.1-4.1" />
      <path d="M5 19.2h14" />
    </svg>
  );
}

/** 文档(协议类入口) */
export function DocIcon({ className }: IconProps) {
  return (
    <svg {...stroke} className={className}>
      <path d="M6.5 3.8h7.2l4 4v12.4a.9.9 0 0 1-.9.9H6.5a.9.9 0 0 1-.9-.9V4.7a.9.9 0 0 1 .9-.9Z" />
      <path d="M13.6 3.9v4.2h4" />
      <path d="M8.6 12.4h6.4M8.6 15.6h4.6" />
    </svg>
  );
}

/** 可以试试:对勾 */
export function CheckIcon({ className }: IconProps) {
  return (
    <svg {...stroke} strokeWidth={2.1} className={className}>
      <path d="m5.6 12.4 4.2 4.2 8.6-9.2" />
    </svg>
  );
}

/** 需要被看见:小提示 */
export function AlertIcon({ className }: IconProps) {
  return (
    <svg {...stroke} className={className}>
      <path d="M12 4.6 3.9 18.5c-.4.7.1 1.5.9 1.5h14.4c.8 0 1.3-.8.9-1.5L12 4.6Z" />
      <path d="M12 10v4.2" />
      <path d="M12 17.2h.01" />
    </svg>
  );
}
