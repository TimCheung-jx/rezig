import { NextResponse } from "next/server";
import { z } from "zod";

import { AiConfigError, AiRequestError } from "@/lib/ai/client";
import {
  createCard,
  createDecode,
  createUser,
  findUserByAnonKey,
} from "@/lib/db";
import { decodeBehavior } from "@/lib/decoder";
import {
  checkRateLimit,
  estimateCostCents,
  getBudget,
  getLimits,
  getQuota,
  recordUsage,
} from "@/lib/usage";

const requestSchema = z.object({
  behaviorText: z
    .string()
    .trim()
    .min(3, "请把孩子的行为描述得再具体一点")
    .max(1000),
  childAgeMonths: z.number().int().min(0).max(216).optional(),
  context: z.string().trim().max(500).optional(),
  anonKey: z.string().trim().min(8).max(64).optional(),
});

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return errorResponse(400, "invalid_json", "请求格式不正确");
  }

  const parsed = requestSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "validation_error",
          message: "请求参数不合法",
          details: parsed.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        },
      },
      { status: 422 },
    );
  }

  const { behaviorText, childAgeMonths, context, anonKey } = parsed.data;
  const limits = getLimits();
  const ip = clientIp(request);

  // 第一道闸门:频率限制(同一家长、同一 IP 分别计,拦在花钱之前)
  const userRate = checkRateLimit(
    `user:${anonKey ?? ip}`,
    limits.ratePerMinute,
  );
  const ipRate = checkRateLimit(`ip:${ip}`, limits.ratePerMinuteIp);
  if (!userRate.ok || !ipRate.ok) {
    return errorResponse(
      429,
      "rate_limited",
      "消息来得有点快,缓一分钟再问就好。你写的内容和记录都还在。",
    );
  }

  // 有匿名标识时先确认用户(便于按人计额度;顺便在第一次提问时建号)
  const user = anonKey
    ? (findUserByAnonKey(anonKey) ?? createUser(anonKey))
    : undefined;

  // 第二道闸门:每日额度(接近月度上限时会自动收紧)
  const quota = getQuota(user?.id);
  if (quota.remaining <= 0) {
    return NextResponse.json(
      {
        error: {
          code: "quota_exceeded",
          message:
            "今天已经聊了不少啦,先歇一歇,明天再来。你和孩子的记录都还在,「我的」里可以随时导出。",
        },
      },
      { status: 429 },
    );
  }

  // 第三道闸门:月度预算熔断(降级为一句友好提示,不报错、不崩)
  const budget = getBudget();
  if (budget.status === "over") {
    return errorResponse(
      503,
      "service_busy",
      "今天问的人有点多,晚一点再来试试。你写的内容和记录都还在。",
    );
  }

  try {
    const result = await decodeBehavior({
      behaviorText,
      childAgeMonths,
      context,
      onUsage: ({ model, ...tokens }) => {
        recordUsage({
          userId: user?.id,
          model,
          usage: tokens,
          costCents: estimateCostCents(tokens),
          status: "ok",
        });
      },
    });

    // 有匿名标识时把记录沉淀下来(阶段 A 免登录)
    if (user) {
      const decode = createDecode({ userId: user.id, behaviorText, result });

      // 分析成功时,同时沉淀一张"心路历程"卡片
      if (result.status === "ok" && result.card) {
        createCard({
          userId: user.id,
          decodeId: decode.id,
          confusion: behaviorText,
          tags: result.card.tags,
          theme: result.card.theme,
          insight: result.card.insight,
        });
      }
    }

    return NextResponse.json(
      { data: result, meta: { quota: getQuota(user?.id) } },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof AiConfigError) {
      console.error("[decodes] 配置缺失:", error.message);
      return errorResponse(500, "config_error", "服务暂未配置完成,请稍后再试");
    }
    if (error instanceof AiRequestError) {
      console.error("[decodes] 模型调用失败:", error.message);
      // 记一笔失败(不含 token),方便在统计页看出上游抖动
      recordUsage({ userId: user?.id, status: "error" });
      return errorResponse(
        502,
        "upstream_error",
        "解读服务暂时不可用,请稍后再试",
      );
    }
    // 出错细节只写服务端日志,不返回给用户
    console.error("[decodes] 处理失败:", error);
    return errorResponse(500, "internal_error", "出了点问题,请稍后再试");
  }
}

function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}

/** 取客户端 IP 只用于频率限制,不落库 */
function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip") ?? "local";
}
