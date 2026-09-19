/**
 * 品牌标志:大象(线稿)。
 *
 * 图形取自开源图标库 **Lucide Lab** 的 `elephant`,路径数据原样使用、未改形。
 * 许可:ISC License —— Copyright (c) for portions of Lucide are held by
 * Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for
 * Lucide are held by Lucide Contributors 2022.
 * 完整许可全文见仓库根目录 `LICENSES/lucide-lab.txt`。
 *
 * 两个用法(配色按设计系统「高山冷光」):
 *   LogoTile —— 冰川青圆角方块 + 夜蓝线稿(青底必须配深色,压白字对比度不达标)
 *   LogoMark —— 同一条线稿的单色版,放在浅底上时用
 *
 * 线稿在小尺寸下会显细,所以方块版把描边加粗到 2.4(缩放后约 1.7 单位)。
 */

const ELEPHANT_PATHS = [
  "M14.5 12H14c-2.8 0-5-2.2-5-5V5a2 2 0 0 1 2-2h2c1.5 0 2.8.8 3.4 2H19c1.7 0 3 1.3 3 3v10m-4-8h.01",
  "M14 10a4 4 0 0 0 4 4a4 4 0 0 1 4 4a2 2 0 0 1-4 0m-8-2v5",
  "M18 14a4 4 0 0 0-4 4v3H6v-2.6c0-1.1-.8-2.3-1.7-3C2.9 14.3 2 12.8 2 11c0-3.3 3.1-6 7-6m-7 6v7",
] as const;

/** 标志方块:森林绿底 + 白色线稿象 */
export function LogoTile({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      role="img"
      aria-label="Rezig 睿泽 标志"
    >
      <rect width="24" height="24" rx="6.6" fill="#82E5E0" />
      <g
        transform="translate(4.4,4.2) scale(0.72)"
        fill="none"
        stroke="#0A1729"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {ELEPHANT_PATHS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}

/** 单色线稿:颜色跟 currentColor,放在浅色底或单色印刷时用 */
export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      role="img"
      aria-label="大象标志"
    >
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {ELEPHANT_PATHS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}
