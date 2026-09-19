/**
 * Step 6 界面验证:首次同意、隐私政策/用户协议、隐私中心的四条数据权利路径。
 * 运行前先启动开发服务器(pnpm dev --port 3002),然后执行:pnpm e2e:step6
 */
import { chromium } from "playwright";

const baseUrl = process.env.E2E_BASE_URL ?? "http://localhost:3002";
let failed = 0;

function check(label, ok, detail) {
  console.log(`${ok ? "✅" : "❌"} ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed += 1;
}

const browser = await chromium.launch();
// 全新的浏览器上下文,相当于第一次使用这个产品的家长
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  // 不用 isMobile:true,原因见 e2e-step4 顶部注释
  deviceScaleFactor: 2,
});

const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));

const question1 = "4 岁女儿最近两周突然怕黑,说衣柜里有大灰狼,以前不这样";
const question2 = "吃饭时一定要用自己的勺子,换了就哭";

try {
  await page.goto(baseUrl, { waitUntil: "networkidle" });

  // 1. 首次使用:必须勾选同意
  await page.getByRole("button", { name: "同意并开始" }).waitFor({
    timeout: 15_000,
  });
  check("第一次打开先看到同意页", true);
  check(
    "没同意之前用不了问答",
    !(await page
      .getByPlaceholder(/说说孩子最近让你困惑的一个行为/)
      .isVisible()
      .catch(() => false)),
  );
  check(
    "没勾选时按钮不可点",
    await page.getByRole("button", { name: "同意并开始" }).isDisabled(),
  );

  // 2. 两份文档在同意之前就能读
  await page.getByRole("link", { name: "《隐私政策》" }).click();
  await page.waitForURL("**/privacy");
  const privacyText = await page.locator("main").innerText();
  check(
    "隐私政策可以打开并讲清了数据权利",
    privacyText.includes("你的权利") && privacyText.includes("注销账号"),
  );
  await page.goto(`${baseUrl}/terms`, { waitUntil: "networkidle" });
  const termsText = await page.locator("main").innerText();
  check(
    "用户协议说明它不是医疗服务",
    termsText.includes("不是医疗或心理咨询") && termsText.includes("注销"),
  );

  // 3. 勾选同意后进入问答
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "同意并开始" }).click();
  await page
    .getByPlaceholder(/说说孩子最近让你困惑的一个行为/)
    .waitFor({ timeout: 15_000 });
  check("勾选同意后可以开始使用", true);

  async function ask(text) {
    await page
      .getByPlaceholder(/说说孩子最近让你困惑的一个行为/)
      .fill(text);
    await page.getByRole("button", { name: "发送" }).click();
    // 先等"正在想"出现,再等它消失,确保这次回答真的回来了
    const thinking = page.getByText("正在结合发展心理学");
    await thinking.waitFor({ timeout: 20_000 });
    await thinking.waitFor({ state: "detached", timeout: 120_000 });
  }

  async function openPrivacyCenter(...waitForText) {
    await page.getByRole("link", { name: "我的" }).click();
    await page.waitForURL("**/me");
    await page.getByRole("link", { name: "隐私中心" }).click();
    await page.waitForURL("**/me/privacy-center");
    await page.getByText("我输入过的内容").waitFor({ timeout: 20_000 });
    for (const text of waitForText) {
      await page.getByText(text, { exact: false }).first().waitFor({
        timeout: 20_000,
      });
    }
  }

  // 4. 提一个问题,作为待管理的记录
  await ask(question1);
  check("提问成功,得到分析", true);

  // 5. 隐私中心:导出
  await openPrivacyCenter("1 条提问记录");
  check("隐私中心列出了这条记录", true);

  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 30_000 }),
    page.getByRole("link", { name: "导出为 JSON 文件" }).click(),
  ]);
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  const exportedText = Buffer.concat(chunks).toString("utf8");
  check(
    "导出触发了一个文件下载",
    download.suggestedFilename().endsWith(".json"),
    download.suggestedFilename(),
  );
  let bundle = null;
  try {
    bundle = JSON.parse(exportedText);
  } catch {
    bundle = null;
  }
  check("导出文件是合法 JSON", Boolean(bundle));
  check(
    "导出文件包含刚输入的内容与卡片",
    Boolean(
      bundle?.questions?.some((item) => item.behaviorText === question1) &&
        bundle?.cards?.length,
    ),
    `questions=${bundle?.questions?.length} cards=${bundle?.cards?.length}`,
  );

  // 6. 删除单条记录
  await page.getByRole("button", { name: "删除这条" }).click();
  await page.getByRole("button", { name: "确定删除" }).click();
  await page
    .getByText("已删除 1 条提问记录", { exact: false })
    .waitFor({ timeout: 20_000 });
  const afterDelete = await page.locator("main").innerText();
  check(
    "删除后给出明确说明(删了什么、立即生效)",
    afterDelete.includes("立即生效,无法恢复"),
  );
  await page.getByText("这里还没有记录").waitFor({ timeout: 20_000 });
  check("删除后列表里没有记录了", true);

  // 7. 再问一条,验证一键清空
  await page.getByRole("link", { name: "问答" }).click();
  await page.waitForURL(baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`);
  await ask(question2);
  await openPrivacyCenter("1 条提问记录");
  await page.getByRole("button", { name: "清空全部输入数据" }).click();
  await page.getByRole("button", { name: "确定清空" }).click();
  await page.getByText("已清空 1 条提问记录").waitFor({ timeout: 20_000 });
  check("清空全部输入数据给出明确说明", true);

  await page.getByRole("link", { name: "心路历程" }).click();
  await page.waitForURL("**/history");
  await page.getByText("这里还是空的").waitFor({ timeout: 20_000 });
  check("清空后心路历程也空了", true);

  // 8. 注销账号:身份确认 → 确认注销
  await openPrivacyCenter("这里还没有记录");
  await page.getByRole("button", { name: "我想注销账号" }).click();
  check(
    "注销前先说明会删掉什么、并提示先导出",
    (await page.locator("main").innerText()).includes("建议先在上方导出"),
  );
  const confirmButton = page.getByRole("button", { name: "确认注销账号" });
  check("没输入确认词时不能注销", await confirmButton.isDisabled());
  await page.getByPlaceholder("注销").fill("注销");
  await confirmButton.click();
  await page.getByText("账号已注销").first().waitFor({ timeout: 20_000 });
  const afterAccountDelete = await page.locator("main").innerText();
  check(
    "注销结果说明写清删了什么、无法恢复",
    afterAccountDelete.includes("已全部删除") &&
      afterAccountDelete.includes("无法恢复"),
  );
  check(
    "注销后提示导出的文件仍可用",
    afterAccountDelete.includes("导出的文件仍在自己的设备上"),
  );

  // 9. 注销后本机不再关联旧记录(同意状态保留,不再弹同意页)
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  check(
    "已同意过的用户不再弹同意页",
    await page
      .getByPlaceholder(/说说孩子最近让你困惑的一个行为/)
      .isVisible({ timeout: 15_000 }),
  );
  await page.getByRole("link", { name: "心路历程" }).click();
  await page.getByText("这里还是空的").waitFor({ timeout: 20_000 });
  check("注销后看不到任何旧记录", true);

  check(
    "页面没有 JavaScript 报错",
    pageErrors.length === 0,
    pageErrors.join(" | "),
  );
} catch (error) {
  // 失败时留下现场:当前地址 + 截图,便于定位是哪一屏出的问题
  try {
    console.error(`失败时页面地址:${page.url()}`);
    await page.screenshot({ path: "/tmp/e2e-step6-fail.png", fullPage: false });
  } catch {
    // 截图失败不影响主流程
  }
  check(`测试中断:${error.message}`, false);
} finally {
  await browser.close();
}

console.log(`\n${failed === 0 ? "全部通过" : `有 ${failed} 项未通过`}`);
process.exit(failed === 0 ? 0 : 1);
