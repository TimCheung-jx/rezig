/**
 * Step 6 验证脚本:导出、删除单条、清空、注销,以及越权与"注销不影响别人"。
 * 运行前先启动开发服务器(pnpm dev --port 3002),然后:pnpm account:verify
 */
import {
  createCard,
  createChild,
  createDecode,
  createUser,
  findUserByAnonKey,
  listCards,
  listDecodeRecords,
} from "../lib/db/index.ts";

const baseUrl = process.env.E2E_BASE_URL ?? "http://localhost:3002";
const anonKey = `verify6-${Date.now()}`;
const otherKey = `verify6-other-${Date.now()}`;
const behaviorText = `verify6 ${new Date().toISOString()} 孩子最近突然怕黑`;

let failed = 0;
function check(label: string, ok: boolean, detail?: string) {
  console.log(`${ok ? "✅" : "❌"} ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed += 1;
}

async function listRecords(key: string) {
  const response = await fetch(
    `${baseUrl}/api/v1/records?anonKey=${encodeURIComponent(key)}`,
  );
  const body = await response.json();
  return (body.data ?? []) as Array<{ id: string; behaviorText: string }>;
}

async function exportData(key: string) {
  const response = await fetch(
    `${baseUrl}/api/v1/account/export?anonKey=${encodeURIComponent(key)}`,
  );
  const text = await response.text();
  return { response, text };
}

// 1. 真实提一个问题:生成一条提问记录 + 一张卡片
const decodeResponse = await fetch(`${baseUrl}/api/v1/decodes`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    behaviorText,
    childAgeMonths: 48,
    anonKey,
  }),
});
check("问答接口返回成功", decodeResponse.status === 200);

const user = findUserByAnonKey(anonKey);
if (!user) {
  check("找到用户", false);
  process.exit(1);
}

// 另外补一条孩子档案与一条手工记录,用于验证"清空保留档案""注销不影响别人"
createChild({
  userId: user.id,
  nickname: "小兔",
  birthYear: 2022,
  birthMonth: 4,
});
const otherUser = findUserByAnonKey(otherKey) ?? createUser(otherKey);
createDecode({
  userId: otherUser.id,
  behaviorText: "别人的记录,不该被动到",
  result: { status: "ok" },
});

const records = await listRecords(anonKey);
check("隐私中心能列出提问记录", records.length === 1, `共 ${records.length} 条`);

// 2. 导出:内容完整、且不含访问凭证
const exported = await exportData(anonKey);
check("导出接口返回 200", exported.response.status === 200);
check(
  "导出以文件形式下载",
  (exported.response.headers.get("content-disposition") ?? "").includes(
    "attachment",
  ),
  exported.response.headers.get("content-disposition") ?? "无",
);

let bundle: {
  account?: unknown;
  children?: unknown[];
  questions?: Array<{ behaviorText?: string }>;
  cards?: unknown[];
} = {};
try {
  bundle = JSON.parse(exported.text);
  check("导出内容是合法 JSON", true);
} catch {
  check("导出内容是合法 JSON", false);
}
check(
  "导出包含提问记录、卡片与孩子档案",
  Boolean(bundle.questions?.length && bundle.cards?.length && bundle.children?.length),
  `questions=${bundle.questions?.length} cards=${bundle.cards?.length} children=${bundle.children?.length}`,
);
check(
  "导出包含刚输入的那条内容",
  Boolean(bundle.questions?.some((item) => item.behaviorText === behaviorText)),
);
check(
  "导出文件不含访问凭证(anonKey)",
  !exported.text.includes(anonKey),
);

// 3. 删除单条:记录与它生成的卡片一起消失
const target = records[0];
const foreignDelete = await fetch(
  `${baseUrl}/api/v1/records/${target.id}?anonKey=${encodeURIComponent(otherKey)}`,
  { method: "DELETE" },
);
check(
  "别人的记录删不掉(404)",
  foreignDelete.status === 404,
  `状态码 ${foreignDelete.status}`,
);
check(
  "越权尝试后记录仍在",
  (await listRecords(anonKey)).length === 1,
);

const deleteResponse = await fetch(
  `${baseUrl}/api/v1/records/${target.id}?anonKey=${encodeURIComponent(anonKey)}`,
  { method: "DELETE" },
);
const deleteBody = await deleteResponse.json();
check("删除自己的记录成功", deleteResponse.status === 200);
check(
  "同时删掉了它生成的卡片",
  deleteBody?.data?.cardsDeleted === 1,
  `cardsDeleted=${deleteBody?.data?.cardsDeleted}`,
);
check("列表里不再有这条记录", (await listRecords(anonKey)).length === 0);
check(
  "数据库里的卡片也已删除",
  listCards(user.id).length === 0,
  `剩余 ${listCards(user.id).length} 张`,
);

// 4. 清空全部输入数据:卡片与记录清空,孩子档案保留
createDecode({ userId: user.id, behaviorText: "清空前的一条", result: {} });
createCard({
  userId: user.id,
  confusion: "清空前的一张卡片",
  tags: ["怕黑"],
  theme: "恐惧与焦虑",
});
const clearResponse = await fetch(
  `${baseUrl}/api/v1/records?anonKey=${encodeURIComponent(anonKey)}`,
  { method: "DELETE" },
);
const clearBody = await clearResponse.json();
check("清空接口返回成功", clearResponse.status === 200);
check(
  "清空返回删除数量",
  clearBody?.data?.decodes === 1 && clearBody?.data?.cards === 1,
  `decodes=${clearBody?.data?.decodes} cards=${clearBody?.data?.cards}`,
);
check("清空后没有提问记录", (await listRecords(anonKey)).length === 0);
check("清空后没有卡片", listCards(user.id).length === 0);
check(
  "孩子的档案保留(未随清空删除)",
  (
    (
      await (
        await fetch(
          `${baseUrl}/api/v1/account?anonKey=${encodeURIComponent(anonKey)}`,
        )
      ).json()
    ).data?.children ?? 0
  ) === 1,
);

// 5. 注销:确认词不对要拦下,确认后数据全部删除、别人不受影响
const wrongConfirm = await fetch(`${baseUrl}/api/v1/account`, {
  method: "DELETE",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ anonKey, confirm: "确认" }),
});
check(
  "确认词不对时拒绝注销(422)",
  wrongConfirm.status === 422,
  `状态码 ${wrongConfirm.status}`,
);
check("被拒绝后账号还在", Boolean(findUserByAnonKey(anonKey)));

createDecode({ userId: user.id, behaviorText: "注销前的一条", result: {} });
const accountDelete = await fetch(`${baseUrl}/api/v1/account`, {
  method: "DELETE",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ anonKey, confirm: "注销" }),
});
const accountBody = await accountDelete.json();
check("注销成功", accountDelete.status === 200);
check(
  "注销返回删掉了什么",
  accountBody?.data?.children === 1 &&
    accountBody?.data?.decodes === 1 &&
    accountBody?.data?.cards === 0,
  JSON.stringify(accountBody?.data),
);
check("账号已不存在,数据不可恢复", !findUserByAnonKey(anonKey));
check("别人的数据没有被动到", Boolean(findUserByAnonKey(otherKey)));

const afterDeleteExport = await exportData(anonKey);
check(
  "注销后再导出会礼貌地说明没有记录(404)",
  afterDeleteExport.response.status === 404,
  `状态码 ${afterDeleteExport.response.status}`,
);
check(
  "注销前导出的文件仍然可用",
  Boolean(bundle.questions?.length && bundle.children?.length),
);

const repeatDelete = await fetch(`${baseUrl}/api/v1/account`, {
  method: "DELETE",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ anonKey, confirm: "注销" }),
});
check(
  "重复注销不报错(按已完成处理)",
  repeatDelete.status === 200,
  `状态码 ${repeatDelete.status}`,
);

check(
  "数据库里已没有该用户的提问记录",
  listDecodeRecords(user.id).length === 0,
);

console.log(`\n${failed === 0 ? "全部通过" : `有 ${failed} 项未通过`}`);
process.exit(failed === 0 ? 0 : 1);
