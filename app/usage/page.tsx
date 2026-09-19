"use client";

import { useEffect, useState } from "react";

import AppBar from "@/components/AppBar";

interface UsageStats {
  today: { calls: number; tokens: number; costCents: number };
  month: {
    calls: number;
    tokens: number;
    costCents: number;
    budgetCents: number;
    ratio: number;
  };
  budget: { budgetCents: number; costCents: number; ratio: number; status: string };
  limits: {
    dailyQuestionLimit: number;
    ratePerMinute: number;
    ratePerMinuteIp: number;
    priceInPerMTokCents: number;
    priceOutPerMTokCents: number;
  };
  recent: Array<{
    kind: string;
    model: string | null;
    totalTokens: number;
    costCents: number;
    status: string;
    createdAt: string;
  }>;
}

/**
 * 用量统计页(只给运营/开发者看,不放进家长导航)。
 * 本地默认不需要口令;设置了 ADMIN_TOKEN 后需用 /usage?token=xxx 打开。
 */
export default function UsagePage() {
  const [stats, setStats] = useState<UsageStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsToken, setNeedsToken] = useState(false);
  const [tokenInput, setTokenInput] = useState("");
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const token =
        new URLSearchParams(window.location.search).get("token") ?? "";
      try {
        const response = await fetch(
          `/api/v1/usage?token=${encodeURIComponent(token)}`,
        );
        const body = await response.json().catch(() => null);
        if (cancelled) return;
        if (response.status === 401) {
          setNeedsToken(true);
          return;
        }
        setNeedsToken(false);
        setStats(body?.data ?? null);
        setError("");
      } catch {
        if (!cancelled) setError("没能读到统计数据,检查一下服务是否在跑。");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  if (needsToken) {
    return (
      <Shell>
        <p className="text-sm leading-relaxed text-ink/70">
          这一页需要访问口令。口令在服务器的 `ADMIN_TOKEN` 里。
        </p>
        <input
          value={tokenInput}
          onChange={(event) => setTokenInput(event.target.value)}
          placeholder="访问口令"
          className="wc-field mt-4"
        />
        <button
          type="button"
          onClick={() => {
            window.history.replaceState(
              null,
              "",
              `/usage?token=${encodeURIComponent(tokenInput.trim())}`,
            );
            setLoading(true);
            setReloadToken((n) => n + 1);
          }}
          className="wc-btn mt-3 px-4 py-2 text-sm"
        >
          查看统计
        </button>
      </Shell>
    );
  }

  return (
    <Shell>
      {loading ? (
        <p className="mt-6 animate-pulse text-sm text-ink/50">正在读取…</p>
      ) : error ? (
        <p className="wc-card wc-card-warm mt-6 p-4 text-sm text-ink/75">
          {error}
        </p>
      ) : stats ? (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <Metric label="今日调用" value={`${stats.today.calls} 次`} />
            <Metric label="今日费用(估)" value={formatCents(stats.today.costCents)} />
            <Metric label="本月调用" value={`${stats.month.calls} 次`} />
            <Metric label="本月费用(估)" value={formatCents(stats.month.costCents)} />
          </div>

          <section className="wc-card mt-6 p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm text-ink/90">月度预算</h2>
              <span className="text-xs text-ink/55">
                {formatCents(stats.budget.costCents)} / {formatCents(stats.budget.budgetCents)}
              </span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-ink/10">
              <div
                className={`h-full rounded-full ${
                  stats.budget.status === "over"
                    ? "bg-danger"
                    : stats.budget.status === "near"
                      ? "bg-warning"
                      : "bg-moss"
                }`}
                style={{
                  width: `${Math.min(100, Math.round(stats.budget.ratio * 100))}%`,
                }}
              />
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink/60">
              {stats.budget.status === "over"
                ? "已到上限:现在会自动熔断,家长侧只会看到「今天问的人有点多」。"
                : stats.budget.status === "near"
                  ? "接近上限:已自动收紧每个家长的当日额度,防止月底失控。"
                  : "预算充足,正常服务中。"}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-ink/45">
              熔断阈值:当月费用达到预算的 100%;达到 80% 先把当日额度收到三分之一。
            </p>
          </section>

          <section className="wc-card mt-6 p-5">
            <h2 className="text-sm text-ink/90">当前配置</h2>
            <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-ink/65">
              <li>◦ 每人每日额度:{stats.limits.dailyQuestionLimit} 次</li>
              <li>◦ 接口限流:{stats.limits.ratePerMinute} 次/分钟(每人)、{stats.limits.ratePerMinuteIp} 次/分钟(每 IP)</li>
              <li>
                ◦ 单价设置:输入 {(stats.limits.priceInPerMTokCents / 100).toFixed(2)} 元 / 百万 token,
                输出 {(stats.limits.priceOutPerMTokCents / 100).toFixed(2)} 元 / 百万 token
              </li>
            </ul>
          </section>

          <section className="wc-card mt-6 p-5">
            <h2 className="text-sm text-ink/90">最近 10 次调用</h2>
            {stats.recent.length === 0 ? (
              <p className="mt-3 text-xs text-ink/55">还没有调用记录。</p>
            ) : (
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-ink/65">
                {stats.recent.map((item, index) => (
                  <li
                    key={`${item.createdAt}-${index}`}
                    className="flex items-baseline justify-between gap-3"
                  >
                    <span>{formatTime(item.createdAt)}</span>
                    <span className="text-ink/50">
                      {item.status === "ok" ? item.model ?? "模型" : "失败"}
                    </span>
                    <span className="text-ink/50">{item.totalTokens} tok</span>
                    <span>{formatCents(item.costCents)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs leading-relaxed text-ink/45">
              这里只记 token 数与预估费用,不记家长输入的内容,也不记 IP。
            </p>
          </section>
        </>
      ) : null}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell theme-light">
      <AppBar title="用量与成本" backHref="/me" backLabel="回到「我的」" />
      <main className="app-main pb-24">
        <h1 className="hand-title text-[21px]">这一页只给你自己看</h1>
        <p className="mt-2 text-[13px] leading-relaxed text-ink/60">
          家长侧看不到这里的内容;超限时他们只会看到一句「今天问的人有点多」。
        </p>
        {children}
      </main>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="wc-card p-4">
      <p className="text-xs text-ink/50">{label}</p>
      <p className="mt-1.5 text-lg text-ink/90">{value}</p>
    </div>
  );
}

function formatCents(cents: number): string {
  return `¥${(cents / 100).toFixed(3)}`;
}

function formatTime(value: string): string {
  // SQLite 存 UTC,展示时还原成本地时间
  const date = new Date(`${value.replace(" ", "T")}Z`);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
