/**
 * 额度、用量与成本保护(服务端专用)
 *
 * 三道闸门,都拦在调用模型之前,顺序:频率限制 → 每日额度 → 月度预算熔断。
 * 设计取舍:
 *   - 家长侧永远不出现"付费""充值"字样:超限只说"今天已经聊了不少,明天再来"
 *   - 额度按"提问次数"计(家长能理解),成本按 token 估(给自己看)
 *   - 危险信号场景不调用模型,因此不计额度、也不产生成本
 *   - 记账表不存 IP、不存用户输入内容,只存 token 数与预估费用
 */
import { randomUUID } from "node:crypto";

import { db } from "./db/index.ts";

/** 阶段 A 只服务国内家长,按 UTC+8 算"今天"与"本月" */
const TZ_OFFSET_MINUTES = 480;
const RATE_WINDOW_MS = 60_000;

export interface Limits {
  /** 每个家长每天能问几次 */
  dailyQuestionLimit: number;
  /** 每月成本上限(单位:分) */
  monthlyBudgetCents: number;
  /** 输入 token 单价(单位:分 / 100 万 token) */
  priceInPerMTokCents: number;
  /** 输出 token 单价(单位:分 / 100 万 token) */
  priceOutPerMTokCents: number;
  /** 每个家长每分钟的请求上限 */
  ratePerMinute: number;
  /** 每个 IP 每分钟的请求上限 */
  ratePerMinuteIp: number;
}

function envNumber(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

/** 每次读取,运营改 .env 重启即生效(不缓存,避免调参要改代码) */
export function getLimits(): Limits {
  return {
    dailyQuestionLimit: envNumber("DAILY_QUESTION_LIMIT", 25),
    monthlyBudgetCents: envNumber("MONTHLY_BUDGET_CENTS", 30_000),
    priceInPerMTokCents: envNumber("AI_PRICE_IN_PER_MTOK_CENTS", 200),
    priceOutPerMTokCents: envNumber("AI_PRICE_OUT_PER_MTOK_CENTS", 800),
    ratePerMinute: envNumber("RATE_LIMIT_PER_MINUTE", 6),
    ratePerMinuteIp: envNumber("RATE_LIMIT_PER_IP_PER_MINUTE", 20),
  };
}

function utcStamp(date: Date): string {
  return date.toISOString().slice(0, 19).replace("T", " ");
}

/** 本地(UTC+8)当天 00:00 对应的 UTC 时间戳,用于和 datetime('now') 比较 */
export function dayStartUtcStamp(now = new Date()): string {
  const shifted = new Date(now.getTime() + TZ_OFFSET_MINUTES * 60_000);
  const localMidnightAsUtc = Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate(),
  );
  return utcStamp(
    new Date(localMidnightAsUtc - TZ_OFFSET_MINUTES * 60_000),
  );
}

/** 本地当月 1 日 00:00 对应的 UTC 时间戳 */
export function monthStartUtcStamp(now = new Date()): string {
  const shifted = new Date(now.getTime() + TZ_OFFSET_MINUTES * 60_000);
  const localMonthStartAsUtc = Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    1,
  );
  return utcStamp(
    new Date(localMonthStartAsUtc - TZ_OFFSET_MINUTES * 60_000),
  );
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

/** 预估一次调用的成本(单位:分,允许小数) */
export function estimateCostCents(
  usage: Pick<TokenUsage, "promptTokens" | "completionTokens">,
  limits = getLimits(),
): number {
  return (
    (usage.promptTokens / 1_000_000) * limits.priceInPerMTokCents +
    (usage.completionTokens / 1_000_000) * limits.priceOutPerMTokCents
  );
}

export function recordUsage(input: {
  userId?: string | null;
  kind?: string;
  model?: string | null;
  usage?: TokenUsage | null;
  costCents?: number;
  status?: "ok" | "error";
}): void {
  db.prepare(
    `INSERT INTO ai_usage
       (id, user_id, kind, model, prompt_tokens, completion_tokens, total_tokens, cost_cents, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    randomUUID(),
    input.userId ?? null,
    input.kind ?? "decode",
    input.model ?? null,
    input.usage?.promptTokens ?? 0,
    input.usage?.completionTokens ?? 0,
    input.usage?.totalTokens ?? 0,
    input.costCents ?? 0,
    input.status ?? "ok",
  );
}

interface UsageAggregate {
  calls: number;
  tokens: number;
  costCents: number;
}

function aggregateSince(sinceStamp: string, userId?: string): UsageAggregate {
  const row = (
    userId
      ? db
          .prepare(
            `SELECT COUNT(*) AS calls,
                    COALESCE(SUM(total_tokens), 0) AS tokens,
                    COALESCE(SUM(cost_cents), 0) AS cost
             FROM ai_usage
             WHERE created_at >= ? AND user_id = ?`,
          )
          .get(sinceStamp, userId)
      : db
          .prepare(
            `SELECT COUNT(*) AS calls,
                    COALESCE(SUM(total_tokens), 0) AS tokens,
                    COALESCE(SUM(cost_cents), 0) AS cost
             FROM ai_usage
             WHERE created_at >= ?`,
          )
          .get(sinceStamp)
  ) as { calls: number; tokens: number; cost: number };

  return {
    calls: row.calls,
    tokens: row.tokens,
    costCents: Number(row.cost.toFixed(4)),
  };
}

export function countUserCallsToday(userId: string, now = new Date()): number {
  return aggregateSince(dayStartUtcStamp(now), userId).calls;
}

export type BudgetStatus = "ok" | "near" | "over";

export interface Budget {
  budgetCents: number;
  costCents: number;
  ratio: number;
  status: BudgetStatus;
}

/** 当月成本是否接近/超过预算上限 */
export function getBudget(now = new Date()): Budget {
  const limits = getLimits();
  const { costCents } = aggregateSince(monthStartUtcStamp(now));
  const ratio = limits.monthlyBudgetCents
    ? costCents / limits.monthlyBudgetCents
    : 0;
  return {
    budgetCents: limits.monthlyBudgetCents,
    costCents,
    ratio,
    status: ratio >= 1 ? "over" : ratio >= 0.8 ? "near" : "ok",
  };
}

export interface Quota {
  limit: number;
  used: number;
  remaining: number;
  /** 接近月度上限时会自动收紧当日额度 */
  shrunk: boolean;
}

export function getQuota(
  userId?: string | null,
  now = new Date(),
): Quota {
  const limits = getLimits();
  const budget = getBudget(now);
  const shrunk = budget.status === "near";
  const limit = shrunk
    ? Math.max(3, Math.floor(limits.dailyQuestionLimit / 3))
    : limits.dailyQuestionLimit;
  const used = userId ? countUserCallsToday(userId, now) : 0;
  return { limit, used, remaining: Math.max(0, limit - used), shrunk };
}

/**
 * 频率限制:进程内存滑动窗口。
 * 单实例够用;将来多实例部署需换成 Redis 或数据库计数(见 README 待办)。
 */
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs = RATE_WINDOW_MS,
): { ok: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const hits = (rateBuckets.get(key) ?? []).filter((at) => at > cutoff);

  if (hits.length >= limit) {
    rateBuckets.set(key, hits);
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((hits[0] + windowMs - now) / 1000),
    );
    return { ok: false, retryAfterSeconds };
  }

  hits.push(now);
  rateBuckets.set(key, hits);
  if (rateBuckets.size > 2000) pruneRateBuckets(cutoff);
  return { ok: true, retryAfterSeconds: 0 };
}

function pruneRateBuckets(cutoff: number) {
  for (const [key, hits] of rateBuckets) {
    const alive = hits.filter((at) => at > cutoff);
    if (alive.length === 0) rateBuckets.delete(key);
    else rateBuckets.set(key, alive);
  }
}

/** 只给运营看的统计(不含任何家长输入内容) */
export function getUsageStats(now = new Date()) {
  const limits = getLimits();
  const month = aggregateSince(monthStartUtcStamp(now));
  const budget = getBudget(now);
  const recent = db
    .prepare(
      `SELECT kind, model, prompt_tokens, completion_tokens, total_tokens,
              cost_cents, status, created_at
       FROM ai_usage
       ORDER BY created_at DESC
       LIMIT 10`,
    )
    .all() as Array<{
    kind: string;
    model: string | null;
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
    cost_cents: number;
    status: string;
    created_at: string;
  }>;

  return {
    today: aggregateSince(dayStartUtcStamp(now)),
    month: { ...month, budgetCents: budget.budgetCents, ratio: budget.ratio },
    budget,
    limits: {
      dailyQuestionLimit: limits.dailyQuestionLimit,
      ratePerMinute: limits.ratePerMinute,
      ratePerMinuteIp: limits.ratePerMinuteIp,
      priceInPerMTokCents: limits.priceInPerMTokCents,
      priceOutPerMTokCents: limits.priceOutPerMTokCents,
    },
    recent: recent.map((row) => ({
      kind: row.kind,
      model: row.model,
      promptTokens: row.prompt_tokens,
      completionTokens: row.completion_tokens,
      totalTokens: row.total_tokens,
      costCents: row.cost_cents,
      status: row.status,
      createdAt: row.created_at,
    })),
  };
}
