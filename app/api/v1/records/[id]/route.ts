import { NextResponse } from "next/server";

import { deleteDecodeRecord, findUserByAnonKey } from "@/lib/db";

/** 删除单条输入记录,连同它自动生成的那张心路历程卡片 */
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
  if (!user) return errorResponse(404, "not_found", "没有找到这条记录");

  const result = deleteDecodeRecord({ id, userId: user.id });
  // 不属于该用户的记录一律当作不存在,避免暴露信息
  if (!result.deleted) {
    return errorResponse(404, "not_found", "没有找到这条记录");
  }

  return NextResponse.json(
    { data: { id, recordsDeleted: 1, cardsDeleted: result.cardsDeleted } },
    { status: 200 },
  );
}

function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}
