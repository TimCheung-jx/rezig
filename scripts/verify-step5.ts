/**
 * Step 5 验证脚本:心路历程的沉淀、读取、编辑、越权防护与删除。
 * 运行前先启动开发服务器(pnpm dev),然后:pnpm cards:verify
 */
import { createCard, findUserByAnonKey, listCards } from "../lib/db/index.ts";

const baseUrl = process.env.E2E_BASE_URL ?? "http://localhost:3002";
const anonKey = `verify5-${Date.now()}`;
const otherKey = `verify5-other-${Date.now()}`;

let failed = 0;
function check(label: string, ok: boolean, detail?: string) {
  console.log(`${ok ? "✅" : "❌"} ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed += 1;
}

interface CardDto {
  id: string;
  confusion: string;
  tags: string[];
  theme: string | null;
  insight: string | null;
  childQuote: string | null;
  audience: string;
  occurredOn: string;
}

async function listCardsViaApi(key: string): Promise<CardDto[]> {
  const response = await fetch(
    `${baseUrl}/api/v1/cards?anonKey=${encodeURIComponent(key)}`,
  );
  const body = await response.json();
  return body.data ?? [];
}

// 1. 真实提一个问题:应当同时生成解码记录与心路历程卡片
const decodeResponse = await fetch(`${baseUrl}/api/v1/decodes`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    behaviorText: "最近两周突然怕黑,说衣柜里有大灰狼,以前不这样",
    childAgeMonths: 48,
    anonKey,
  }),
});
const decodeBody = await decodeResponse.json();
check("问答接口返回成功", decodeResponse.status === 200);
check(
  "返回内容里带上了卡片信息(主题/标签/金句)",
  Boolean(
    decodeBody?.data?.card?.theme &&
      decodeBody?.data?.card?.tags?.length &&
      decodeBody?.data?.card?.insight,
  ),
  decodeBody?.data?.card
    ? `${decodeBody.data.card.theme} | ${decodeBody.data.card.tags.join("、")}`
    : "无",
);

// 2. 心路历程接口应当能读到这张自动生成的卡片
const afterDecode = await listCardsViaApi(anonKey);
check("时间线读到了自动沉淀的卡片", afterDecode.length === 1);
check(
  "卡片字段完整",
  Boolean(
    afterDecode[0]?.confusion &&
      afterDecode[0]?.tags?.length &&
      afterDecode[0]?.theme &&
      afterDecode[0]?.insight,
  ),
);

// 3. 再补两张不同主题的卡片,验证排序与主题聚合
const user = findUserByAnonKey(anonKey);
if (!user) {
  check("找到用户", false);
  process.exit(1);
}
createCard({
  userId: user.id,
  confusion: "抢玩具就动手打人",
  tags: ["打人/咬人"],
  theme: "自我认知与情绪表达",
  insight: "他还不会说,只好先动手",
  occurredOn: "2026-09-01",
});
createCard({
  userId: user.id,
  confusion: "上幼儿园一个月了还是不肯进去",
  tags: ["入园焦虑"],
  theme: "入学与适应",
  insight: "他每天走进那扇门,都是一次小小的勇敢",
  occurredOn: "2026-09-10",
});

const three = await listCardsViaApi(anonKey);
check("共读到 3 张卡片", three.length === 3, `实际 ${three.length}`);
check(
  "按时间倒序排列",
  three[0]?.occurredOn >= three[1]?.occurredOn &&
    three[1]?.occurredOn >= three[2]?.occurredOn,
  three.map((c) => c.occurredOn).join(" → "),
);
check(
  "每张卡片都有主题(可用于聚合)",
  three.every((card) => Boolean(card.theme)),
  three.map((c) => c.theme).join(" / "),
);

// 4. 编辑:改归属标签 + 补上孩子的原话
const target = three[0];
const patchResponse = await fetch(`${baseUrl}/api/v1/cards/${target.id}`, {
  method: "PATCH",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    anonKey,
    audience: "for_child",
    childQuote: "妈妈,衣柜里有大灰狼",
  }),
});
check("编辑卡片成功", patchResponse.status === 200);

const afterPatch = (await listCardsViaApi(anonKey)).find(
  (card) => card.id === target.id,
);
check(
  "编辑内容已保存",
  afterPatch?.audience === "for_child" &&
    afterPatch?.childQuote === "妈妈,衣柜里有大灰狼",
  `audience=${afterPatch?.audience}`,
);

// 5. 越权防护:换一个匿名标识,不能改也不能删别人的卡片
const foreignPatch = await fetch(`${baseUrl}/api/v1/cards/${target.id}`, {
  method: "PATCH",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ anonKey: otherKey, audience: "private" }),
});
const foreignDelete = await fetch(
  `${baseUrl}/api/v1/cards/${target.id}?anonKey=${encodeURIComponent(otherKey)}`,
  { method: "DELETE" },
);
check(
  "别人的卡片改不了(404)",
  foreignPatch.status === 404,
  `状态码 ${foreignPatch.status}`,
);
check(
  "别人的卡片删不掉(404)",
  foreignDelete.status === 404,
  `状态码 ${foreignDelete.status}`,
);

// 6. 删除:自己的卡片可以删,且数据库同步
const deleteResponse = await fetch(
  `${baseUrl}/api/v1/cards/${target.id}?anonKey=${encodeURIComponent(anonKey)}`,
  { method: "DELETE" },
);
check("删除自己的卡片成功", deleteResponse.status === 200);
const rows = listCards(user.id);
check(
  "数据库里的记录同步减少",
  rows.length === 2 && !rows.some((row) => row.id === target.id),
  `剩余 ${rows.length} 条`,
);

console.log(`\n${failed === 0 ? "全部通过" : `有 ${failed} 项未通过`}`);
process.exit(failed === 0 ? 0 : 1);
