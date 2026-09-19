import type { Metadata } from "next";
import Link from "next/link";

import AppBar from "@/components/AppBar";

export const metadata: Metadata = {
  title: "用户协议 · Rezig 睿泽",
};

// 正式上线前请由执业律师审阅定稿
export default function TermsPage() {
  return (
    <div className="app-shell theme-light">
      <AppBar title="用户协议" backHref="/me" backLabel="回到「我的」" />
      <main className="app-main pb-24">
        <h1 className="hand-title text-[21px]">我们之间的约定</h1>
        <p className="mt-2 text-xs text-ink/45">
          版本 v0.1 草案 · 生效日期:待定 · 最近更新:待定
        </p>
        <p className="wc-card wc-card-warm mt-6 p-4 text-xs leading-relaxed text-ink/65">
          正式上线前,这份协议会由执业律师按实际情况审阅定稿。当前版本供你了解我们的约定。
        </p>

        <Section title="重要提示">
          <p>
            欢迎使用「Rezig 睿泽」。请先读完这份协议,再决定是否使用。你勾选&quot;同意&quot;
            或开始使用本产品,即表示你已阅读并同意本协议。
          </p>
        </Section>

        <Section title="一、服务说明">
          <List
            items={[
              "「Rezig 睿泽」是一款 AI 辅助的育儿理解工具,提供行为解码与心路历程记录",
              "本产品不是医疗或心理咨询、治疗服务,不提供诊断与治疗",
              "AI 输出是基于你提供的信息生成的可能性分析,仅供参考,不构成任何专业意见",
              "如孩子出现自伤、持续情绪异常、发育明显滞后等危险信号,请立即寻求专业帮助,不要依赖本产品判断",
            ]}
          />
        </Section>

        <Section title="二、账号与使用">
          <List
            items={[
              "请你确认自己具备孩子的父母或监护人身份,并对填写的信息负责",
              "阶段 A 不需要注册:你的记录绑定在本机生成的匿名标识上,换设备或清除浏览器数据后将无法找回,请在「隐私中心」先导出",
              "请妥善保管你的设备,避免他人在你的设备上读到孩子的记录",
            ]}
          />
        </Section>

        <Section title="三、服务费用">
          <List
            items={[
              "当前阶段全部功能免费开放,不向你收取任何费用",
              "未来如推出付费服务,会在购买前显著展示价格与权益,由你主动确认,不默认勾选、不自动扣费",
              "无论是否付费,你已产生的记录都可以查看与导出,我们不会锁定你记录的内容",
            ]}
          />
        </Section>

        <Section title="四、用户行为规范">
          <List
            items={[
              "只输入你有权处理的信息,不输入他人的隐私",
              "不上传违法、侵权、虚假或误导性内容",
              "不尝试破解、反向工程或干扰产品正常运行",
            ]}
          />
        </Section>

        <Section title="五、内容与知识产权">
          <List
            items={[
              "你对自己输入的内容保留全部权利;为提供服务,你授权我们在必要范围内存储与处理这些内容,不用于其他商业目的",
              "AI 生成的内容(如行为解读、心路历程卡片)授予你个人、非商业用途的使用许可",
              "本产品的名称、标识、插画与界面设计归我们所有",
            ]}
          />
        </Section>

        <Section title="六、隐私保护">
          <p>
            你和孩子的信息处理规则,详见
            <Link
              href="/privacy"
              className="mx-1 text-moss-deep underline underline-offset-2"
            >
              《隐私政策》
            </Link>
            ,它与本协议共同构成我们之间的完整约定。
          </p>
        </Section>

        <Section title="七、未成年人保护">
          <List
            items={[
              "本产品不直接面向未成年人收集个人信息,不向未成年人提供独立注册入口",
              "孩子的信息由监护人负责管理,请避免在公共场所或不可信设备上留存",
            ]}
          />
        </Section>

        <Section title="八、免责声明">
          <List
            items={[
              "AI 存在局限,生成内容可能不准确、不完整或不适用,请结合实际情况判断",
              "本产品提供的所有内容均不构成医疗、心理、法律或其他专业意见",
              "因不可抗力、网络故障、第三方服务中断导致的服务异常,我们会尽力修复",
            ]}
          />
        </Section>

        <Section title="九、协议的变更">
          <List
            items={[
              "协议更新时会标注版本号与生效日期",
              "重大变更会通过弹窗或显著位置告知;变更生效后你继续使用,视为接受变更后的协议",
            ]}
          />
        </Section>

        <Section title="十、终止与账号注销">
          <List
            items={[
              "你可以随时在「我的」-「隐私中心」注销账号",
              "注销前请先导出你希望保留的记录;注销后数据立即删除,无法恢复",
            ]}
          />
        </Section>

        <Section title="十一、争议解决">
          <p>
            本协议的订立、效力、解释与争议解决适用中华人民共和国法律。因本协议产生的争议,
            双方应友好协商解决。
          </p>
        </Section>

        <Section title="十二、联系我们">
          <p>
            如你对本协议有任何疑问,请联系:邮箱
            <a
              href="mailto:support@example.com"
              className="mx-1 text-moss-deep underline underline-offset-2"
            >
              support@example.com
            </a>
            。
          </p>
        </Section>
      </main>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="wc-rule mt-8 pt-5">
      <h2 className="book-title text-[15px] text-ink/90">{title}</h2>
      <div className="mt-3 text-sm leading-relaxed text-ink/70">{children}</div>
    </section>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="mt-2 space-y-1.5">
      {items.map((item) => (
        <li key={item}>◦ {item}</li>
      ))}
    </ul>
  );
}
