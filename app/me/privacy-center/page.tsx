"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import AppBar from "@/components/AppBar";
import { ChevronRightIcon, DownloadIcon } from "@/components/AppIcons";
import BottomNav from "@/components/BottomNav";
import {
  STORAGE_KEYS,
  removeStored,
  useStoredString,
} from "@/lib/client/local";

interface RecordItem {
  id: string;
  behaviorText: string;
  createdAt: string;
}

interface Summary {
  children: number;
  decodes: number;
  cards: number;
}

const EMPTY_SUMMARY: Summary = { children: 0, decodes: 0, cards: 0 };

export default function PrivacyCenterPage() {
  const [anonKey] = useStoredString(STORAGE_KEYS.anonKey, "");
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [summary, setSummary] = useState<Summary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmAccount, setConfirmAccount] = useState(false);
  const [confirmWord, setConfirmWord] = useState("");
  const [accountDeleted, setAccountDeleted] = useState(false);

  const reload = useCallback(() => setReloadToken((n) => n + 1), []);

  useEffect(() => {
    // 还没有匿名标识(家长还没问过问题)时不需要请求,空状态由派生值处理
    if (!anonKey) return;
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const [recordsResponse, summaryResponse] = await Promise.all([
          fetch(`/api/v1/records?anonKey=${encodeURIComponent(anonKey)}`),
          fetch(`/api/v1/account?anonKey=${encodeURIComponent(anonKey)}`),
        ]);
        const recordsBody = await recordsResponse.json().catch(() => null);
        const summaryBody = await summaryResponse.json().catch(() => null);
        if (cancelled) return;
        setRecords(recordsBody?.data ?? []);
        setSummary(summaryBody?.data ?? EMPTY_SUMMARY);
      } catch {
        if (!cancelled) setError("没能读到你的数据,请检查网络后再试一次。");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [anonKey, reloadToken]);

  async function deleteOne(id: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/v1/records/${id}?anonKey=${encodeURIComponent(anonKey)}`,
        { method: "DELETE" },
      );
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error("delete failed");
      const cards = body?.data?.cardsDeleted ?? 0;
      setNotice(
        `已删除 1 条提问记录,以及它生成的 ${cards} 张心路历程卡片。立即生效,无法恢复。`,
      );
      setConfirmId(null);
      reload();
    } catch {
      setError("没能删掉这条记录,请稍后再试。");
    } finally {
      setBusy(false);
    }
  }

  async function clearAll() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/v1/records?anonKey=${encodeURIComponent(anonKey)}`,
        { method: "DELETE" },
      );
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error("clear failed");
      const decodes = body?.data?.decodes ?? 0;
      const cards = body?.data?.cards ?? 0;
      setNotice(
        `已清空 ${decodes} 条提问记录与 ${cards} 张心路历程卡片。立即生效,无法恢复。` +
          (summary.children > 0
            ? "孩子的档案(昵称、出生年月)还在,如需一并删除请注销账号。"
            : ""),
      );
      setConfirmClear(false);
      reload();
    } catch {
      setError("没能清空,请稍后再试。");
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ anonKey, confirm: confirmWord.trim() }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.error?.message ?? "注销没成功,请稍后再试。");
        return;
      }
      const data = body?.data ?? EMPTY_SUMMARY;
      // 本机不再关联这个账号:清掉匿名标识与对话记录
      removeStored(
        STORAGE_KEYS.anonKey,
        STORAGE_KEYS.conversation,
        STORAGE_KEYS.childAgeYears,
      );
      setRecords([]);
      setSummary(EMPTY_SUMMARY);
      setConfirmWord("");
      setAccountDeleted(true);
      setNotice(
        `账号已注销:${data.children ?? 0} 条孩子档案、${data.decodes ?? 0} 条提问记录、` +
          `${data.cards ?? 0} 张心路历程卡片已全部删除。立即生效,无法恢复。` +
          "你之前导出的文件仍在自己的设备上,可以继续打开。",
      );
    } catch {
      setError("网络好像不太稳定,注销没有完成,你的数据还在。");
    } finally {
      setBusy(false);
    }
  }

  const hasRecords = records.length > 0;
  // 只有确实在等接口返回时才显示"正在读取"
  const showLoading = Boolean(anonKey) && loading;

  return (
    <div className="app-shell">
      <AppBar title="隐私中心" backHref="/me" />
      <main className="app-main">
        <h1 className="hand-title text-[21px]">你的数据,你随时可以拿走或删掉</h1>
        <p className="mt-2 text-[13px] leading-relaxed text-ink/60">
          {showLoading
            ? "正在读取…"
            : `这里是你在本机记录的全部内容:${summary.decodes} 条提问记录、${summary.cards} 张心路历程卡片、${summary.children} 条孩子档案。`}
        </p>

        {notice ? (
          <p className="wc-card wc-card-moss mt-6 p-4 text-sm leading-relaxed text-ink/80">
            {notice}
          </p>
        ) : null}
        {error ? (
          <p className="wc-card wc-card-warm mt-6 p-4 text-sm leading-relaxed text-ink/75">
            {error}
          </p>
        ) : null}

        <Section
          title="导出我的数据"
          hint="结构化 JSON,包含你输入过的内容与生成的心路历程。"
        >
          {anonKey && !accountDeleted ? (
            <a
              href={`/api/v1/account/export?anonKey=${encodeURIComponent(anonKey)}`}
              download
              className="flex w-full items-center gap-3 rounded-xl border border-ink/15 px-4 py-3"
            >
              <DownloadIcon className="h-5 w-5 text-moss" />
              <span className="flex-1">
                <span className="app-row-title block">导出为 JSON 文件</span>
                <span className="app-row-sub block">
                  结构化数据,不含访问凭证,可以放心保存
                </span>
              </span>
              <ChevronRightIcon className="app-chevron h-5 w-5" />
            </a>
          ) : (
            <p className="text-sm text-ink/50">还没有可以导出的内容。</p>
          )}
          <div className="wc-card wc-card-quiet mt-4 p-4 text-xs leading-relaxed text-ink/55">
            心路历程 PDF 画册:还在做,很快就能导出。
          </div>
        </Section>

        <Section
          title="我输入过的内容"
          hint="删掉一条,它自动生成的那张卡片也会一起删掉。"
        >
          {!anonKey || records.length === 0 ? (
            <p className="text-sm text-ink/50">这里还没有记录。</p>
          ) : (
            <ul className="space-y-3">
              {records.map((record) => (
                <li
                  key={record.id}
                  className="wc-card p-4"
                >
                  <p className="text-xs text-ink/45">
                    {formatDate(record.createdAt)}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-ink/80">
                    {record.behaviorText.length > 80
                      ? `${record.behaviorText.slice(0, 80)}…`
                      : record.behaviorText}
                  </p>
                  {confirmId === record.id ? (
                    <div className="mt-3 flex items-center gap-3 text-xs">
                      <span className="text-ink/60">
                        删掉后就找不回来了,确定吗?
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void deleteOne(record.id)}
                        className="wc-btn wc-btn-warm px-3 py-1"
                      >
                        确定删除
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmId(null)}
                        className="text-ink/50"
                      >
                        先留着
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmId(record.id)}
                      className="mt-3 text-xs text-ink/45 underline-offset-2 hover:underline"
                    >
                      删除这条
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section
          title="清空全部输入数据"
          hint="删掉所有提问记录与心路历程卡片;孩子的档案保留。"
        >
          {hasRecords && !accountDeleted ? (
            confirmClear ? (
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="text-ink/60">
                  清空后什么都找不回来了,建议先导出。
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void clearAll()}
                  className="wc-btn wc-btn-warm px-3 py-1"
                >
                  确定清空
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="text-ink/50"
                >
                  先留着
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="wc-btn wc-btn-ghost px-4 py-2 text-sm"
              >
                清空全部输入数据
              </button>
            )
          ) : (
            <p className="text-sm text-ink/50">没有需要清空的内容。</p>
          )}
        </Section>

        <Section
          title="注销账号"
          hint="账号里的全部内容会被删除,立即生效,无法恢复。"
        >
          {accountDeleted ? (
            <div className="text-sm leading-relaxed text-ink/70">
              <p>账号已注销。想重新开始,回到问答页写一句就好,会是一个全新的记录本。</p>
              <Link
                href="/"
                className="wc-btn mt-3 px-4 py-2 text-sm"
              >
                回到问答
              </Link>
            </div>
          ) : !confirmAccount ? (
            <button
              type="button"
              onClick={() => setConfirmAccount(true)}
              className="wc-btn wc-btn-ghost px-4 py-2 text-sm"
            >
              我想注销账号
            </button>
          ) : (
            <div className="space-y-3 text-sm leading-relaxed text-ink/70">
              <p>
                注销会删除:孩子档案 {summary.children} 条、提问记录 {summary.decodes} 条、
                心路历程卡片 {summary.cards} 张。
              </p>
              <p>建议先在上方导出你的数据,导出后这一步随时可以再回来做。</p>
              <label className="block text-xs text-ink/60">
                确认身份:请手动输入「注销」两个字
                <input
                  value={confirmWord}
                  onChange={(event) => setConfirmWord(event.target.value)}
                  placeholder="注销"
                  className="wc-field mt-2"
                />
              </label>
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  disabled={busy || confirmWord.trim() !== "注销"}
                  onClick={() => void deleteAccount()}
                  className="wc-btn wc-btn-warm px-3 py-1"
                >
                  确认注销账号
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmAccount(false);
                    setConfirmWord("");
                  }}
                  className="text-ink/50"
                >
                  再想想
                </button>
              </div>
            </div>
          )}
        </Section>
      </main>
      <BottomNav />
    </div>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-6">
      <p className="app-list-title !mt-0">{title}</p>
      <div className="wc-card p-4">
        <p className="text-xs leading-relaxed text-ink/55">{hint}</p>
        <div className="mt-3">{children}</div>
      </div>
    </section>
  );
}

function formatDate(value: string): string {
  // SQLite 存的是 UTC(datetime('now')),展示时按本机时区还原成日期
  const date = new Date(value.replace(" ", "T") + "Z");
  if (Number.isNaN(date.getTime())) return value;
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日`;
}
