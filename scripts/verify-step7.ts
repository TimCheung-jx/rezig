/**
 * Step 7 验证脚本:每日额度、接口限流、月度预算熔断、用量统计。
 *
 * 先启动开发服务器(pnpm dev),然后按需跑:
 *   pnpm quota:verify      # 额度(含 1 次真实模型调用,验证扣减)
 *   pnpm ratelimit:verify  # 限流(用危险信号场景,不调用模型,零成本)
 *   pnpm fuse:verify       # 预算熔断与"接近上限自动收紧"(零模型调用)
 *
 * 做法说明:额度和预算都靠环境变量调参,而 Next 不允许同一目录起第二个
 * dev server,所以这里改成"直接往数据库写记账行"来制造真实状态,
 * 再打真实接口看拦不拦;所有写入都在 finally 里清理干净。
 */
import { randomUUID } from "node:crypto";

import { createUser, db, findUserByAnonKey } from "../lib/db/index.ts";
import {
  countUserCallsToday,
  getBudget,
  getLimits,
  getQuota,
  monthStartUtcStamp,
} from "../lib/usage.ts";

const baseUrl = process.env.E2E_BASE_URL ?? "http://localhost:3002";
const mode = process.argv[2] ?? "quota";
const FUSE_MARKER = "verify7-fuse";

let failed = 0;
function check(label: string, ok: boolean, detail?: string) {
  console.log(`${ok ? "✅" : "❌"} ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed += 1;
}

const FORBIDDEN_WORDS = ["付费", "充值", "购买", "会员", "套餐"];
const hasNoSalesTalk = (text: string) =>
  !FORBIDDEN_WORDS.some((word) => text.includes(word));

const NORMAL_QUESTION = "4 岁女儿最近两周突然怕黑,说衣柜里有大灰狼";
const RISK_QUESTION = "孩子最近经常说自己不想活了";

async function ask(anonKey: string, behaviorText: string) {
  const response = await fetch(`${baseUrl}/api/v1/decodes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ behaviorText, childAgeMonths: 48, anonKey }),
  });
  return { status: response.status, body: await response.json().catch(() => null) };
}

async function usageStats() {
  const response = await fetch(`${baseUrl}/api/v1/usage`);
  return { status: response.status, data: (await response.json().catch(() => null))?.data };
}

/** 造 n 条"今天已经问过"的记账行(0 成本,不污染预算) */
function seedTodayCalls(userId: string, n: number): string[] {
  const ids: string[] = [];
  for (let index = 0; index < n; index += 1) {
    const id = randomUUID();
    ids.push(id);
    db.prepare(
      `INSERT INTO ai_usage (id, user_id, kind, model, total_tokens, cost_cents, status)
       VALUES (?, ?, 'decode', 'verify', 0, 0, 'ok')`,
    ).run(id, userId);
  }
  return ids;
}

/** 造一条"本月已经花了这么多钱"的记账行 */
function seedMonthCost(costCents: number, marker = FUSE_MARKER): string {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO ai_usage (id, user_id, kind, model, total_tokens, cost_cents, status, created_at)
     VALUES (?, NULL, ?, 'verify', 0, ?, 'ok', datetime('now'))`,
  ).run(id, marker, costCents);
  return id;
}

function removeUsageRows(ids: string[]) {
  const statement = db.prepare("DELETE FROM ai_usage WHERE id = ?");
  for (const id of ids) statement.run(id);
}

function removeUserByAnonKey(anonKey: string) {
  const user = findUserByAnonKey(anonKey);
  if (!user) return;
  db.prepare("DELETE FROM ai_usage WHERE user_id = ?").run(user.id);
  db.prepare("DELETE FROM users WHERE id = ?").run(user.id);
}

const limits = getLimits();
console.log(
  `当前服务器配置:每日额度 ${limits.dailyQuestionLimit} 次 / 月预算 ` +
    `${(limits.monthlyBudgetCents / 100).toFixed(2)} 元 / 限流 ` +
    `${limits.ratePerMinute} 次每分钟\n`,
);

if (mode === "quota") {
  const anonKey = `verify7-quota-${Date.now()}`;
  const user = createUser(anonKey);
  let seeded: string[] = [];
  try {
    // 1. 正常情况下确实会扣减额度(这一次是真实模型调用)
    const first = await ask(anonKey, NORMAL_QUESTION);
    check("第 1 次提问正常返回", first.status === 200, `状态码 ${first.status}`);
    check(
      "返回里告诉家长今天还剩几次",
      first.body?.meta?.quota?.remaining === limits.dailyQuestionLimit - 1,
      JSON.stringify(first.body?.meta?.quota),
    );
    check(
      "数据库里记下了这次调用(含 token 与费用)",
      countUserCallsToday(user.id) === 1,
      `实际 ${countUserCallsToday(user.id)} 次`,
    );

    // 2. 把今天的额度用完,再问一次应当被拦下(不再调用模型)
    seeded = seedTodayCalls(user.id, limits.dailyQuestionLimit - 1);
    check(
      "额度已用满",
      getQuota(user.id).remaining === 0,
      JSON.stringify(getQuota(user.id)),
    );

    const blocked = await ask(anonKey, NORMAL_QUESTION);
    const message: string = blocked.body?.error?.message ?? "";
    check(
      "超额度被拦下(429 quota_exceeded)",
      blocked.status === 429 && blocked.body?.error?.code === "quota_exceeded",
      `状态码 ${blocked.status} / ${blocked.body?.error?.code}`,
    );
    check("超限文案不出现付费字样", hasNoSalesTalk(message), message);
    check(
      "超限文案安抚到位(告诉家长明天再来、记录还在)",
      message.includes("明天") && message.includes("记录都还在"),
      message,
    );
    check(
      "被拦下时没有产生新的模型调用",
      countUserCallsToday(user.id) === limits.dailyQuestionLimit,
      `实际 ${countUserCallsToday(user.id)} 次`,
    );
  } finally {
    removeUsageRows(seeded);
    removeUserByAnonKey(anonKey);
  }
} else if (mode === "ratelimit") {
  const anonKey = `verify7-rate-${Date.now()}`;
  const rounds = limits.ratePerMinute + 1;
  const statuses: number[] = [];
  const codes: string[] = [];

  // 危险信号场景不调用模型:既验证限流,也顺便确认红线场景仍然优先引导就医
  for (let index = 0; index < rounds; index += 1) {
    const result = await ask(anonKey, RISK_QUESTION);
    statuses.push(result.status);
    codes.push(result.body?.error?.code ?? result.body?.data?.status ?? "");
  }

  check(
    `前 ${limits.ratePerMinute} 次正常(危险信号仍走引导就医)`,
    statuses.slice(0, limits.ratePerMinute).every((code) => code === 200) &&
      codes.slice(0, limits.ratePerMinute).every((code) => code === "seek_help"),
    JSON.stringify(codes.slice(0, limits.ratePerMinute)),
  );
  check(
    `第 ${rounds} 次被限流拦下(429 rate_limited)`,
    statuses[rounds - 1] === 429 && codes[rounds - 1] === "rate_limited",
    `${statuses[rounds - 1]} / ${codes[rounds - 1]}`,
  );

  const limited = await ask(anonKey, RISK_QUESTION);
  const message: string = limited.body?.error?.message ?? "";
  check(
    "限流文案友好、不含付费字样、并说明内容还在",
    hasNoSalesTalk(message) && message.includes("缓一分钟") && message.includes("都还在"),
    message,
  );
  check(
    "限流拦截不代表服务出问题(统计接口仍可用)",
    (await usageStats()).status === 200,
  );
} else if (mode === "fuse") {
  const anonKey = `verify7-fuse-${Date.now()}`;
  const user = createUser(anonKey);
  const seeded: string[] = [];
  try {
    // 1. 先把当月费用推到预算的 85%:应当自动收紧当日额度(降级)
    seeded.push(seedMonthCost(Math.round(limits.monthlyBudgetCents * 0.85)));
    const budget = getBudget();
    const quota = getQuota(user.id);
    check(
      "当月费用达到预算 85% 时状态为 near",
      budget.status === "near",
      `status=${budget.status} ratio=${budget.ratio.toFixed(3)}`,
    );
    check(
      "接近上限时自动收紧当日额度",
      quota.shrunk && quota.limit < limits.dailyQuestionLimit,
      `limit=${quota.limit}(原 ${limits.dailyQuestionLimit}) shrunk=${quota.shrunk}`,
    );

    // 2. 再把费用推到预算之上:应当熔断,并给出友好降级提示
    seeded.push(seedMonthCost(Math.round(limits.monthlyBudgetCents * 0.2), FUSE_MARKER));
    check("当月费用越过预算上限", getBudget().status === "over");

    const blocked = await ask(anonKey, NORMAL_QUESTION);
    const message: string = blocked.body?.error?.message ?? "";
    check(
      "熔断时返回友好降级提示(503 service_busy)",
      blocked.status === 503 && blocked.body?.error?.code === "service_busy",
      `状态码 ${blocked.status} / ${blocked.body?.error?.code}`,
    );
    check(
      "熔断文案不出现付费字样、也不暴露技术细节",
      hasNoSalesTalk(message) && message.includes("晚一点") && !/\d{3}|error/i.test(message),
      message,
    );

    // 3. 熔断只是"少干活",系统本身必须还活着
    const cards = await fetch(
      `${baseUrl}/api/v1/cards?anonKey=${encodeURIComponent(anonKey)}`,
    );
    check("熔断期间其他接口仍然可用(系统没崩)", cards.status === 200);
    check("熔断期间统计页仍可访问", (await usageStats()).status === 200);
  } finally {
    removeUsageRows(seeded);
    removeUserByAnonKey(anonKey);
  }

  check(
    "清理后预算恢复正常",
    getBudget().status !== "over",
    `本月已花 ¥${(getBudget().costCents / 100).toFixed(3)}`,
  );
} else if (mode === "stats") {
  const stats = await usageStats();
  check("统计接口可用", stats.status === 200);
  check(
    "统计里有当日次数与预估费用",
    typeof stats.data?.today?.calls === "number" &&
      typeof stats.data?.today?.costCents === "number",
    `今日 ${stats.data?.today?.calls} 次 / ¥${((stats.data?.today?.costCents ?? 0) / 100).toFixed(3)}`,
  );
  check(
    "统计里有本月费用与预算对照",
    stats.data?.month?.budgetCents === limits.monthlyBudgetCents,
    `本月 ¥${((stats.data?.month?.costCents ?? 0) / 100).toFixed(3)} / ¥${((stats.data?.month?.budgetCents ?? 0) / 100).toFixed(2)}`,
  );
  check(
    "统计不记家长输入内容(只有 token 与费用字段)",
    Array.isArray(stats.data?.recent) &&
      stats.data.recent.every(
        (item: Record<string, unknown>) => !("text" in item) && !("ip" in item),
      ),
  );
  check(
    "本月起点按本地时区(UTC+8)计算",
    monthStartUtcStamp().endsWith("16:00:00"),
    monthStartUtcStamp(),
  );
} else {
  check(`未知的验证模式:${mode}`, false);
}

console.log(`\n${failed === 0 ? "全部通过" : `有 ${failed} 项未通过`}`);
process.exit(failed === 0 ? 0 : 1);
