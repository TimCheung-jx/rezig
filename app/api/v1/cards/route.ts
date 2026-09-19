import { NextResponse } from "next/server";
import { z } from "zod";

import { findUserByAnonKey, listCards } from "@/lib/db";

const querySchema = z.object({
  anonKey: z.string().trim().min(8).max(64),
});

export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    anonKey: url.searchParams.get("anonKey") ?? "",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "validation_error", message: "缺少有效的用户标识" } },
      { status: 422 },
    );
  }

  const user = findUserByAnonKey(parsed.data.anonKey);
  // 找不到用户时返回空列表,而不是报错(家长第一次打开就是这个状态)
  if (!user) return NextResponse.json({ data: [] }, { status: 200 });

  const cards = listCards(user.id).map((card) => ({
    id: card.id,
    confusion: card.confusion,
    tags: safeParseTags(card.tags),
    theme: card.theme,
    insight: card.insight,
    childQuote: card.child_quote,
    audience: card.audience,
    occurredOn: card.occurred_on,
    createdAt: card.created_at,
  }));

  return NextResponse.json({ data: cards }, { status: 200 });
}

function safeParseTags(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((t) => typeof t === "string") : [];
  } catch {
    return [];
  }
}
