"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { LogoTile } from "@/components/Logo";
import {
  CONSENT_VERSION,
  STORAGE_KEYS,
  useStoredJson,
} from "@/lib/client/local";

interface ConsentRecord {
  version: string;
  agreedAt: string;
}

// 首次使用必须勾选同意后才能进入(见《隐私政策》第七条、《用户协议》重要提示)
// 隐私政策与用户协议本身要先能读,所以这两页不拦
export default function ConsentGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [consent, setConsent] = useStoredJson<ConsentRecord | null>(
    STORAGE_KEYS.consent,
    null,
  );
  const [checked, setChecked] = useState(false);

  // 同意页拦的是家长要用的功能:两份文档要先能读,
  // /usage 是运营自用统计,不该被家长的同意状态挡住。
  const isExemptPage =
    pathname.startsWith("/privacy") ||
    pathname.startsWith("/terms") ||
    pathname.startsWith("/usage") ||
    pathname.startsWith("/logo-lab");
  if (isExemptPage || consent?.version === CONSENT_VERSION) {
    return <>{children}</>;
  }

  return (
    <div className="app-shell">
      <main className="app-main pb-[200px]">
        <LogoTile className="h-20 w-20" />
        <h1 className="hand-title mt-5 text-[26px]">Rezig 睿泽</h1>
        <div className="app-list mt-7">
          {[
            "它只给可能性,不做诊断,也不替代医生或心理咨询",
            "只收集必要的信息:孩子的出生年月,不要精确生日",
            "你的记录不会用于广告或推荐,也不会对外出售",
            "记录可以导出、删除,账号随时可以注销",
          ].map((text) => (
            <p
              key={text}
              className="app-row app-row-sub !block text-[13px] leading-relaxed"
            >
              {text}
            </p>
          ))}
        </div>
        <label className="mt-6 flex items-start gap-3 px-1 text-[13px] leading-relaxed text-ink/75">
          <input
            type="checkbox"
            checked={checked}
            onChange={(event) => setChecked(event.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
          />
          <span>
            我已阅读并同意
            <Link
              href="/terms"
              className="mx-1 text-moss-deep underline underline-offset-2"
            >
              《用户协议》
            </Link>
            与
            <Link
              href="/privacy"
              className="mx-1 text-moss-deep underline underline-offset-2"
            >
              《隐私政策》
            </Link>
          </span>
        </label>
      </main>
      <div className="cta-dock">
        <div className="mx-auto w-full max-w-md px-5 pt-6 pb-2">
          <button
            type="button"
            disabled={!checked}
            onClick={() =>
              setConsent({
                version: CONSENT_VERSION,
                agreedAt: new Date().toISOString(),
              })
            }
            className="wc-btn wc-btn-solid w-full py-3.5 text-[15px]"
          >
            同意并开始
          </button>
          <p className="mt-2.5 text-center text-[11px] leading-relaxed text-ink/45">
            不同意也可以先看看两份文档,读完了再决定。
          </p>
        </div>
      </div>
    </div>
  );
}
