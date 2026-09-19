"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ChatIcon, JournalIcon, UserIcon } from "@/components/AppIcons";

const items = [
  { href: "/", label: "问答", Icon: ChatIcon },
  { href: "/history", label: "心路历程", Icon: JournalIcon },
  { href: "/me", label: "我的", Icon: UserIcon },
];

/** 底部标签栏(手机 App 样式),固定在最底部并自动避让 Home 指示条 */
export default function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="tab-bar">
      <div className="tab-bar-inner">
        {items.map(({ href, label, Icon }) => {
          // 子页面(如 /me/privacy-center)也让对应的一栏保持高亮
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              data-active={active}
              aria-current={active ? "page" : undefined}
              className="tab-item"
            >
              <span className="tab-icon">
                <Icon className="h-6 w-6" />
              </span>
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
