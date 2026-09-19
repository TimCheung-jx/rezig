import { NextResponse } from "next/server";
import { z } from "zod";

import { deleteCard, findUserByAnonKey, updateCard } from "@/lib/db";

const patchSchema = z.object({
  anonKey: z.string().trim().min(8).max(64),
  audience: z.enum(["private", "for_child"]).optional(),
  childQuote: z.string().trim().max(200).nullable().optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const payload = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(payload);
  if (!parsed.success) {
    return errorResponse(422, "validation_error", "请求参数不合法");
  }

  const user = findUserByAnonKey(parsed.data.anonKey);
  if (!user) return errorResponse(404, "not_found", "没有找到这张卡片");

  const updated = updateCard({
    id,
    userId: user.id,
    audience: parsed.data.audience,
    childQuote: parsed.data.childQuote,
  });
  // 不属于该用户的卡片一律当作不存在,避免暴露信息
  if (!updated) return errorResponse(404, "not_found", "没有找到这张卡片");

  return NextResponse.json(
    {
      data: {
        id: updated.id,
        audience: updated.audience,
        childQuote: updated.child_quote,
      },
    },
    { status: 200 },
  );
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const url = new URL(request.url);
  const anonKey = url.searchParams.get("anonKey") ?? "";

  if (anonKey.length < 8) {
    return errorResponse(422, "validation_error", "缺少有效的用户标识");
  }

  const user = findUserByAnonKey(anonKey);
  if (!user) return errorResponse(404, "not_found", "没有找到这张卡片");

  const deleted = deleteCard({ id, userId: user.id });
  if (!deleted) return errorResponse(404, "not_found", "没有找到这张卡片");

  return NextResponse.json({ data: { id, deleted: true } }, { status: 200 });
}

function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}
