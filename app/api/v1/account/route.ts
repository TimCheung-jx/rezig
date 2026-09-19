import { NextResponse } from "next/server";
import { z } from "zod";

import {
  countUserRows,
  deleteUser,
  findUserByAnonKey,
} from "@/lib/db";

const querySchema = z.object({
  anonKey: z.string().trim().min(8).max(64),
});

// 注销是不可回退的操作:必须由用户手写这两个字确认(阶段 A 无登录,以此做身份确认)
const CONFIRM_WORD = "注销";

const deleteSchema = z.object({
  anonKey: z.string().trim().min(8).max(64),
  confirm: z.literal(CONFIRM_WORD),
});

/** 账号概况:注销前让家长清楚"会删掉哪些东西" */
export async function GET(request: Request) {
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
      { data: { children: 0, decodes: 0, cards: 0, createdAt: null } },
      { status: 200 },
    );
  }

  return NextResponse.json(
    { data: { ...countUserRows(user.id), createdAt: user.created_at } },
    { status: 200 },
  );
}

/** 注销账号:级联删除该用户的全部数据 */
export async function DELETE(request: Request) {
  const payload = await request.json().catch(() => null);
  const parsed = deleteSchema.safeParse(payload);

  if (!parsed.success) {
    return errorResponse(
      422,
      "validation_error",
      `请手动输入「${CONFIRM_WORD}」两个字确认`,
    );
  }

  const user = findUserByAnonKey(parsed.data.anonKey);
  // 已经注销过再点一次,按"已完成"处理,不让用户看到报错
  if (!user) {
    return NextResponse.json(
      { data: { children: 0, decodes: 0, cards: 0, deletedAt: null } },
      { status: 200 },
    );
  }

  const counts = countUserRows(user.id);
  deleteUser(user.id);

  return NextResponse.json(
    { data: { ...counts, deletedAt: new Date().toISOString() } },
    { status: 200 },
  );
}

function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}
