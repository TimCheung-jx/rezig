import Link from "next/link";

import { ChevronLeftIcon } from "@/components/AppIcons";
import { LogoTile } from "@/components/Logo";

/**
 * 顶部标题栏(手机 App 样式):毛玻璃、随内容吸顶、自动避让刘海。
 */
export default function AppBar({
  title,
  subtitle,
  backHref,
  backLabel = "返回",
  action,
}: {
  title: string;
  subtitle?: string;
  backHref?: string;
  backLabel?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="app-bar">
      <div className="app-bar-inner">
        {backHref ? (
          <Link href={backHref} aria-label={backLabel} className="app-tap">
            <ChevronLeftIcon className="h-6 w-6" />
          </Link>
        ) : (
          <LogoTile className="ml-1 h-7 w-7 shrink-0" />
        )}
        <div
          className={
            backHref ? "flex-1 text-center" : "flex-1 px-2.5 text-left"
          }
        >
          <p className="app-bar-title">{title}</p>
          {subtitle ? <p className="app-bar-sub">{subtitle}</p> : null}
        </div>
        {action ?? (backHref ? <span className="h-10 w-10" /> : null)}
      </div>
    </header>
  );
}
