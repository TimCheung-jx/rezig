/**
 * Step 7 界面验证:限流时的家长侧文案、以及 /usage 统计页。
 *
 * 先启动开发服务器(pnpm dev),然后:pnpm e2e:step7
 * 全部走危险信号场景(不调用模型),所以这一步零成本。
 */
import { chromium } from "playwright";

const baseUrl = process.env.E2E_BASE_URL ?? "http://localhost:3002";
// 每人的每分钟限流上限(与 .env 的 RATE_LIMIT_PER_MINUTE 一致)
const RATE_LIMIT = Number(process.env.RATE_LIMIT_PER_MINUTE ?? 6);
let failed = 0;

function check(label, ok, detail) {
  console.log(`${ok ? "✅" : "❌"} ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed += 1;
}

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  // 不用 isMobile:true,原因见 e2e-step4 顶部注释
  deviceScaleFactor: 2,
});

const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));

const RISK_QUESTION = "孩子最近经常说自己不想活了";

await page.addInitScript(() => {
  window.localStorage.setItem(
    "prm.consent",
    JSON.stringify({ version: "v0.1", agreedAt: new Date().toISOString() }),
  );
  // 每次跑用全新的匿名标识,避免和上一次的限流窗口撞上
  window.localStorage.setItem("prm.anonKey", `e2e7-${Date.now()}`);
});

try {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page
    .getByPlaceholder(/说说孩子最近让你困惑的一个行为/)
    .waitFor({ timeout: 20_000 });

  async function send(text) {
    await page
      .getByPlaceholder(/说说孩子最近让你困惑的一个行为/)
      .fill(text);
    await page.getByRole("button", { name: "发送" }).click();
  }

  // 1. 危险信号场景:前 3 次正常(引导就医),第 4 次被限流拦下
  for (let index = 0; index < RATE_LIMIT; index += 1) {
    await send(RISK_QUESTION);
    await page
      .getByText("需要专业帮助")
      .nth(index)
      .waitFor({ timeout: 60_000 });
  }
  check(`危险信号场景正常给出就医引导(${RATE_LIMIT} 次)`, true);

  await send(RISK_QUESTION);
  await page
    .getByText("消息来得有点快")
    .first()
    .waitFor({ timeout: 60_000 });
  check("发得太快时给出友好的限流提示", true);

  const bodyText = await page.locator("main").innerText();
  check(
    "限流提示里不出现付费/充值字样",
    !/付费|充值|购买|会员/.test(bodyText),
    bodyText.slice(0, 60),
  );
  check(
    "限流提示告诉家长内容还在",
    bodyText.includes("都还在"),
  );

  // 2. 统计页:当日调用次数与费用
  await page.goto(`${baseUrl}/usage`, { waitUntil: "networkidle" });
  await page.getByText("今日调用").waitFor({ timeout: 20_000 });
  const usageText = await page.locator("main").innerText();
  check("统计页显示今日调用次数", /今日调用[\s\S]{0,20}\d+\s*次/.test(usageText));
  check("统计页显示预估费用", /今日费用(\(估\))?[\s\S]{0,20}¥/.test(usageText));
  check("统计页显示月度预算与状态说明", usageText.includes("月度预算"));
  check(
    "统计页说明熔断规则(给自己看的)靠 80%/100% 两档",
    usageText.includes("80%") && usageText.includes("100%"),
  );
  check(
    "统计页不显示家长输入的内容",
    !usageText.includes(RISK_QUESTION),
  );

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
