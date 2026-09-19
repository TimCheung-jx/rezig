/**
 * Step 2 验证脚本:数据层能否持久化,且字段符合隐私要求。
 * 运行:pnpm db:verify
 */
import {
  countUserRows,
  createCard,
  createChild,
  createDecode,
  createUser,
  db,
  deleteUser,
} from "../lib/db/index.ts";

let failed = 0;

function check(label: string, ok: boolean, detail?: string) {
  console.log(`${ok ? "✅" : "❌"} ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed += 1;
}

const anonKey = `verify-${Date.now()}`;

// 1. 匿名用户(免登录)
const user = createUser(anonKey);
check("创建匿名用户", Boolean(user.id), `id=${user.id.slice(0, 8)}…`);

// 2. 孩子:只到出生年月
const child = createChild({
  userId: user.id,
  nickname: "小米",
  birthYear: 2023,
  birthMonth: 3,
});
check(
  "创建孩子(出生年月)",
  child.birth_year === 2023 && child.birth_month === 3,
  `${child.birth_year}-${String(child.birth_month).padStart(2, "0")}`,
);

// 3. 写入一条解码记录
const decode = createDecode({
  userId: user.id,
  childId: child.id,
  behaviorText: "最近突然怕黑,说衣柜里有大灰狼",
  result: {
    hypotheses: [
      { text: "想象力发展,分不清想象与现实", basis: "皮亚杰前运算期" },
      { text: "睡前安全感需求", basis: "依恋理论" },
    ],
    stage: "3-5 岁 · 想象力爆发期",
    avoid: ["不要说'这有什么好怕的'"],
    try: ["先接住情绪", "开小夜灯", "睡前小仪式"],
    seekHelp: "若持续数月并影响睡眠与白天状态,建议寻求专业帮助",
  },
});
const readBack = db
  .prepare("SELECT * FROM decodes WHERE id = ?")
  .get(decode.id) as { result_json: string };
check(
  "写入并读回解码记录",
  JSON.parse(readBack.result_json).hypotheses.length === 2,
  `假设数=${JSON.parse(readBack.result_json).hypotheses.length}`,
);

// 4. 沉淀一张成长卡片
const card = createCard({
  userId: user.id,
  childId: child.id,
  confusion: "突然怕黑,还说看见大灰狼",
  tags: ["怕黑/夜间恐惧"],
  insight: "她不是胆小,是想象力跑在了现实前面",
  childQuote: "妈妈,衣柜里有大灰狼",
  audience: "for_child",
});
check(
  "沉淀成长卡片",
  card.audience === "for_child" && JSON.parse(card.tags)[0] === "怕黑/夜间恐惧",
);

// 5. 隐私红线:children 表不得出现"日"级生日字段
const columns = (
  db.prepare("PRAGMA table_info(children)").all() as { name: string }[]
).map((c) => c.name);
check(
  "孩子表只存出生年月(无精确生日字段)",
  columns.includes("birth_year") &&
    columns.includes("birth_month") &&
    !columns.some((name) => /birthday|birth_date|exact/i.test(name)),
  `字段:${columns.join(", ")}`,
);

// 6. 注销:级联删除全部数据
const before = countUserRows(user.id);
deleteUser(user.id);
const after = countUserRows(user.id);
check(
  "注销后级联删除(孩子/记录/卡片)",
  before.decodes === 1 && after.children + after.decodes + after.cards === 0,
  `删除前 ${before.children}/${before.decodes}/${before.cards} → 删除后 0/0/0`,
);

console.log(`\n${failed === 0 ? "全部通过" : `有 ${failed} 项未通过`}`);
process.exit(failed === 0 ? 0 : 1);
