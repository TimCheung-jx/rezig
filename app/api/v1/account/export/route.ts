import { NextResponse } from "next/server";
import { z } from "zod";

import {
  findUserByAnonKey,
  listCards,
  listChildren,
  listDecodes,
} from "@/lib/db";

const querySchema = z.object({
  anonKey: z.string().trim().min(8).max(64),
});

/**
 * 导出该用户的全部数据(隐私红线第 7 条:不锁用户数据)。
 *
 * 导出文件里不放 anonKey —— 它是访问账号的凭证,
 * 文件转发出去后不应让别人凭它读到账号。
 */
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
    return errorResponse(404, "not_found", "还没有可以导出的记录");
  }

  const exportedAt = new Date().toISOString();
  const bundle = {
    app: "Rezig 睿泽",
    formatVersion: 1,
    exportedAt,
    account: {
      createdAt: user.created_at,
      phone: user.phone,
    },
    children: listChildren(user.id).map((child) => ({
      nickname: child.nickname,
      birthYear: child.birth_year,
      birthMonth: child.birth_month,
      gender: child.gender,
      createdAt: child.created_at,
    })),
    questions: listDecodes(user.id).map((decode) => ({
      behaviorText: decode.behavior_text,
      createdAt: decode.created_at,
      result: safeParseJson(decode.result_json),
    })),
    cards: listCards(user.id).map((card) => ({
      confusion: card.confusion,
      tags: safeParseJson(card.tags) ?? [],
      theme: card.theme,
      insight: card.insight,
      childQuote: card.child_quote,
      audience: card.audience,
      occurredOn: card.occurred_on,
      createdAt: card.created_at,
    })),
  };

  const day = exportedAt.slice(0, 10);
  const asciiName = `rezig-export-${day}.json`;
  const chineseName = `睿泽-数据导出-${day}.json`;

  return new NextResponse(`${JSON.stringify(bundle, null, 2)}\n`, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(chineseName)}`,
      "Cache-Control": "no-store",
    },
  });
}

function safeParseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}
