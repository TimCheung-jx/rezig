/**
 * 品牌母题:同心弧(DESIGN.md §6「感知半径」)。
 * 以某个锚点为圆心,3–4 道同心弧向外扩散,透明度递减。
 *
 * 两种用法:
 *   Arcs        —— 背景纹样,永远在内容之下
 *   ThinkingArcs —— AI 思考态:弧逐层向外扩散并淡出(不是转圈 spinner)
 */

const RINGS = [28, 50, 72, 95];

export function Arcs({ className = "" }: { className?: string }) {
  return (
    <svg className={`arcs ${className}`} viewBox="0 0 200 200" aria-hidden="true">
      {RINGS.map((r, index) => (
        <circle
          key={r}
          className={`arcs-${index + 1}`}
          cx="100"
          cy="100"
          r={r}
          strokeWidth="1.2"
        />
      ))}
    </svg>
  );
}

export function ThinkingArcs({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`arc-thinking ${className}`}
      viewBox="0 0 48 48"
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="9" strokeWidth="1.6" />
      <circle cx="24" cy="24" r="9" strokeWidth="1.6" />
      <circle cx="24" cy="24" r="9" strokeWidth="1.6" />
    </svg>
  );
}
