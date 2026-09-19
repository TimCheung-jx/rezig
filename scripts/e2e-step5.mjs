/**
 * Step 5 界面验证:提问后自动生成卡片,时间线可查看、编辑、删除。
 * 运行前先启动开发服务器(pnpm dev),然后执行:pnpm e2e:step5
 */
import { chromium } from "playwright";

const baseUrl = process.env.E2E_BASE_URL ?? "http://localhost:3002";
let failed = 0;

function check(label, ok, detail) {
  console.log(`${ok ? "✅" : "❌"} ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed += 1;
}

const browser = await chromium.launch();
// 每次用全新的浏览器上下文,相当于一个全新的家长(空记录)
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  // 不用 isMobile:true,原因见 e2e-step4 顶部注释
  deviceScaleFactor: 2,
});

const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));

// Step 6 起首次使用要先同意协议;这里直接写入同意状态,本脚本只验证心路历程
await page.addInitScript(() => {
  window.localStorage.setItem(
    "prm.consent",
    JSON.stringify({ version: "v0.1", agreedAt: new Date().toISOString() }),
  );
});

try {
  await page.goto(baseUrl, { waitUntil: "networkidle" });

  // 先看空状态
  await page.getByRole("link", { name: "心路历程" }).click();
  await page.waitForURL("**/history");
  await page.getByText("这里还是空的").waitFor({ timeout: 15_000 });
  check("没有记录时显示空状态", true);

  // 去问一个问题
  await page.getByRole("link", { name: "去问一个问题" }).click();
  await page.waitForURL(baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`);
  await page
    .getByPlaceholder(/说说孩子最近让你困惑的一个行为/)
    .fill("4 岁女儿最近两周突然怕黑,说衣柜里有大灰狼,以前不这样");
  await page.getByRole("combobox").selectOption("4");
  await page.getByRole("button", { name: "发送" }).click();
  await page
    .getByText("孩子可能在经历什么")
    .first()
    .waitFor({ timeout: 120_000 });
  check("提问成功,得到分析", true);

  // 回到心路历程:应当自动多出一张卡片
  await page.getByRole("link", { name: "心路历程" }).click();
  await page.waitForURL("**/history");
  await page.getByText("共 1 张").waitFor({ timeout: 20_000 });
  check("时间线自动出现 1 张卡片", true);

  // 卡片上应当有金句与状态标签
  const cardText = await page.locator("article").first().innerText();
  check("卡片显示状态标签", /怕黑|焦虑|恐惧/.test(cardText), cardText.slice(0, 40));
  check("卡片显示 AI 金句(带引号)", cardText.includes("「"));

  // 展开卡片,改归属标签并保存
  await page.locator("article").first().locator("button").first().click();
  await page.getByRole("button", { name: "以后想给孩子看" }).click();
  await page
    .getByPlaceholder("孩子说过的原话,以后会是最珍贵的一句")
    .fill("妈妈,衣柜里有大灰狼");
  await page.getByRole("button", { name: "保存" }).click();

  // 保存后卡片会收起并重新拉取列表;等它稳下来再展开,避免点到正在重建的节点
  await page
    .getByRole("button", { name: "以后想给孩子看" })
    .waitFor({ state: "detached", timeout: 20_000 });
  await page.getByText("共 1 张").waitFor({ timeout: 20_000 });

  // 重新展开,确认修改已保存
  await page.locator("article").first().locator("button").first().click();
  const childChip = page.getByRole("button", { name: "以后想给孩子看" });
  const chipActive = (await childChip.getAttribute("data-active")) === "true";
  check("归属标签已改为「以后想给孩子看」", chipActive);
  check(
    "孩子的原话已保存",
    await page.getByText("「妈妈,衣柜里有大灰狼」").isVisible(),
  );

  // 按主题视图
  await page.getByRole("button", { name: "收起" }).click();
  await page.getByRole("button", { name: "按主题" }).click();
  const themeText = await page.locator("main").innerText();
  check(
    "按主题视图能看到主题分组",
    /恐惧与焦虑|社交与同伴|自我认知与情绪表达|家庭关系|习惯与自理|语言与认知|入学与适应|健康与安全/.test(
      themeText,
    ),
  );

  // 删除这张卡片(二次确认)
  await page.getByRole("button", { name: "时间线" }).click();
  await page.locator("article").first().locator("button").first().click();
  await page.getByRole("button", { name: "删除这张" }).click();
  check("删除需要二次确认", await page.getByText("确定删除?").isVisible());
  await page.getByRole("button", { name: "删除", exact: true }).click();
  await page.getByText("这里还是空的").waitFor({ timeout: 20_000 });
  check("删除后回到空状态", true);

  check(
    "页面没有 JavaScript 报错",
    pageErrors.length === 0,
    pageErrors.join(" | "),
  );
} catch (error) {
  check(`测试中断:${error.message}`, false);
} finally {
  await browser.close();
}

console.log(`\n${failed === 0 ? "全部通过" : `有 ${failed} 项未通过`}`);
process.exit(failed === 0 ? 0 : 1);
