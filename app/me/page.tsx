import Link from "next/link";

import AppBar from "@/components/AppBar";
import {
  ChevronRightIcon,
  DocIcon,
  DownloadIcon,
  UserIcon,
} from "@/components/AppIcons";
import BottomNav from "@/components/BottomNav";

const entries = [
  {
    href: "/me/privacy-center",
    label: "隐私中心",
    hint: "导出、删除、注销账号",
    tone: "app-icon-moss",
    Icon: DownloadIcon,
  },
  {
    href: "/privacy",
    label: "隐私政策",
    hint: "我们怎么处理你和孩子的信息",
    tone: "app-icon-clay",
    Icon: DocIcon,
  },
  {
    href: "/terms",
    label: "用户协议",
    hint: "我们之间的约定",
    tone: "app-icon-blue",
    Icon: UserIcon,
  },
];

const promises = [
  "只收集必要的信息:孩子的出生年月,不收集精确生日",
  "你的记录不会被用于广告或推荐,也不会对外出售",
  "记录可以导出、删除,账号随时可以注销",
];

export default function MePage() {
  return (
    <div className="app-shell">
      <AppBar title="我的" />
      <main className="app-main">
        <section className="wc-card p-5">
          <h1 className="hand-title text-[21px]">你的数据,由你决定</h1>
          <div className="mt-4 space-y-2.5 text-[13px] leading-relaxed text-ink/70">
            {promises.map((promise) => (
              <p key={promise} className="flex gap-2">
                <span className="text-moss">◦</span>
                <span>{promise}</span>
              </p>
            ))}
          </div>
        </section>

        <p className="app-list-title">数据与隐私</p>
        <div className="app-list">
          {entries.map((entry) => (
            <Link key={entry.href} href={entry.href} className="app-row">
              <span className={`app-icon ${entry.tone}`}>
                <entry.Icon className="h-5 w-5" />
              </span>
              <span className="flex-1">
                <span className="app-row-title block">{entry.label}</span>
                <span className="app-row-sub block">{entry.hint}</span>
              </span>
              <ChevronRightIcon className="app-chevron h-5 w-5" />
            </Link>
          ))}
        </div>

        <p className="app-list-title">关于</p>
        <div className="app-list">
          <div className="app-row">
            <span className="flex-1">
              <span className="app-row-title block">版本</span>
              <span className="app-row-sub block">
                v0.1 · 阶段 A(试用版,功能与协议还在迭代)
              </span>
            </span>
          </div>
          <div className="app-row">
            <span className="flex-1">
              <span className="app-row-title block">这是工具,不是医生</span>
              <span className="app-row-sub block">
                AI 只给可能性,不做诊断;出现危险信号请直接寻求专业帮助
              </span>
            </span>
          </div>
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
