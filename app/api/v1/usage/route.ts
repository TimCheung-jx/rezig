import { NextResponse } from "next/server";

import { getUsageStats } from "@/lib/usage";

/**
 * 运营自用统计:当日/当月调用次数与预估费用。
 *
 * 配置了 ADMIN_TOKEN 时必须带上 ?token=(上线前必须配置,见 README)。
 * 只返回聚合数字与 token 数,不含任何家长输入的内容。
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const expected = process.env.ADMIN_TOKEN;

  if (expected && url.searchParams.get("token") !== expected) {
    return NextResponse.json(
      { error: { code: "unauthorized", message: "需要访问口令" } },
      { status: 401 },
    );
  }

  return NextResponse.json(
    { data: getUsageStats(), meta: { protectedByToken: Boolean(expected) } },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
