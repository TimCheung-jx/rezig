/**
 * Step 4 界面自动验证:走通一次问答,并确认刷新后记录还在。
 * 运行前先启动开发服务器(pnpm dev),然后执行:pnpm e2e:step4
 * 可用 E2E_BASE_URL 指定地址,默认 http://localhost:3002
 */
import { chromium } from "playwright";

const baseUrl = process.env.E2E_BASE_URL ?? "http://localhost:3002";
let failed = 0;

function check(label, ok, detail) {
  console.log(`${ok ? "✅" : "❌"} ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed += 1;
}

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  // 不用 isMobile:true —— Playwright 的移动端模拟会把布局视口算得比可视区高
  // (844 → 922),导致固定在底部的标签栏落到可视区之外,点不到也截不到。
  // 真机上浏览器按可视视口定位固定元素,不存在这个问题。
  deviceScaleFactor: 2,
});

const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));

// Step 6 起首次使用要先同意协议;这里直接写入同意状态,本脚本只验证问答本身
await page.addInitScript(() => {
  window.localStorage.setItem(
    "prm.consent",
    JSON.stringify({ version: "v0.1", agreedAt: new Date().toISOString() }),
  );
});

try {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  check(
    "首屏加载,显示引导语",
    await page.getByText("装在口袋里的儿童心理分析师").isVisible(),
  );
  check(
    "空状态有使用提示",
    await page.getByText("这里给的是可能性,不是诊断结论").isVisible(),
  );

  // 选择孩子年龄(选填)
  await page.getByRole("combobox").selectOption("4");

  // 输入并发送
  await page
    .getByPlaceholder(/说说孩子最近让你困惑的一个行为/)
    .fill(
      "4 岁女儿最近两周突然怕黑,晚上一定要开灯睡,还说衣柜里有大灰狼。以前不这样",
    );
  await page.getByRole("button", { name: "发送" }).click();

  const thinkingVisible = await page
    .getByText("正在结合发展心理学想一想…")
    .isVisible()
    .catch(() => false);
  check("发送后出现「正在想」的反馈", thinkingVisible);

  // 等待结果卡片(真实调用模型,给足时间)
  await page
    .getByText("孩子可能在经历什么")
    .first()
    .waitFor({ timeout: 120_000 });
  check("问答走通,出现结构化结果卡片", true);
  check(
    "结果卡片包含「可以试试」分区",
    await page.getByText("可以试试").first().isVisible(),
  );
  check(
    "结果卡片包含「先别这样做」分区",
    await page.getByText("先别这样做").first().isVisible(),
  );
  check(
    "结果卡片带免责说明",
    await page.getByText("不是诊断结论").first().isVisible(),
  );

  // 刷新页面:记录应当还在
  await page.reload({ waitUntil: "networkidle" });
  check(
    "刷新后记录仍在(本地保存生效)",
    await page
      .getByText("孩子可能在经历什么")
      .first()
      .isVisible()
      .catch(() => false),
  );

  // 底部导航
  await page.getByRole("link", { name: "心路历程" }).click();
  await page.waitForURL("**/history");
  check(
    "底部导航可切换到心路历程",
    // 用 heading 角色定位:Next 的路由播报器里也会出现同样的文字
    await page
      .getByRole("heading", { name: "你和孩子之间的记录" })
      .isVisible(),
  );

  await page.getByRole("link", { name: "我的" }).click();
  await page.waitForURL("**/me");
  check(
    "底部导航可切换到我的",
    await page
      .getByRole("heading", { name: "你的数据,由你决定" })
      .isVisible(),
  );

  check(
    "页面没有 JavaScript 报错",
    pageErrors.length === 0,
    pageErrors.join(" | "),
  );

  // 接口失败时应当给出友好提示,而不是技术错误
  await page.getByRole("link", { name: "问答" }).click();
  await page.waitForURL(baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`);
  await page.route("**/api/v1/decodes", (route) => route.abort());
  await page
    .getByPlaceholder(/说说孩子最近让你困惑的一个行为|把上面那几件事补充一下/)
    .fill("测试一下网络异常时的提示");
  await page.getByRole("button", { name: "发送" }).click();
  await page
    .getByText("网络好像不太稳定")
    .first()
    .waitFor({ timeout: 20_000 });
  check("接口失败时显示友好提示", true);
  await page.unroute("**/api/v1/decodes");
} catch (error) {
  check(`测试中断:${error.message}`, false);
} finally {
  await browser.close();
}

console.log(`\n${failed === 0 ? "全部通过" : `有 ${failed} 项未通过`}`);
process.exit(failed === 0 ? 0 : 1);
