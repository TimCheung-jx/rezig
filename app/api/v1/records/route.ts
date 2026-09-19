import { NextResponse } from "next/server";
import { z } from "zod";

import {
  clearUserInputs,
  findUserByAnonKey,
  listDecodeRecords,
} from "@/lib/db";

const querySchema = z.object({
  anonKey: z.string().trim().min(8).max(64),
});

/** 列出家长输入过的提问记录(隐私中心逐条管理用) */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    anonKey: url.searchParams.get("anonKey") ?? "",
  });

  if (!parsed.success) {
    return errorResponse(422, "validation_error", "缺少有效的用户标识");
  }

  const user = findUserByAnonKey(parsed.data.anonKey);
  // 还没有记录时返回空列表,而不是报错
  if (!user) return NextResponse.json({ data: [] }, { status: 200 });

  const records = listDecodeRecords(user.id).map((row) => ({
    id: row.id,
    behaviorText: row.behavior_text,
    createdAt: row.created_at,
  }));

  return NextResponse.json({ data: records }, { status: 200 });
}

/** 一键清空全部输入数据(提问记录与卡片),保留孩子档案 */
export async function DELETE(request: Request) {
  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    anonKey: url.searchParams.get("anonKey") ?? "",
  });

  if (!parsed.success) {
    return errorResponse(422, "validation_error", "缺少有效的用户标识");
  }

  const user = findUserByAnonKey(parsed.data.anonKey);
  if (!user) {
    return NextResponse.json(
      { data: { decodes: 0, cards: 0, children: 0 } },
      { status: 200 },
    );
  }

  const cleared = clearUserInputs(user.id);
  return NextResponse.json(
    { data: { ...cleared, children: 0 } },
    { status: 200 },
  );
}

function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}
