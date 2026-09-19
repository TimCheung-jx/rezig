import type { Metadata } from "next";

import AppBar from "@/components/AppBar";

export const metadata: Metadata = {
  title: "隐私政策 · Rezig 睿泽",
};

// 正式上线前请换成项目真实联系邮箱,并由执业律师审阅定稿
export default function PrivacyPage() {
  return (
    <div className="app-shell theme-light">
      <AppBar title="隐私政策" backHref="/me" backLabel="回到「我的」" />
      <main className="app-main pb-24">
        <h1 className="hand-title text-[21px]">
          我们怎么处理你和孩子的信息
        </h1>
        <p className="mt-2 text-xs text-ink/45">
          版本 v0.1 草案 · 生效日期:待定 · 最近更新:待定
        </p>
        <p className="wc-card wc-card-warm mt-6 p-4 text-xs leading-relaxed text-ink/65">
          正式上线前,这份政策会由执业律师按实际情况审阅定稿。当前版本供你了解我们的做法。
        </p>

        <Section title="引言">
          <p>
            「Rezig 睿泽」(以下简称&quot;本产品&quot;)是一款帮助父母理解孩子行为与内心世界的
            AI 育儿工具。孩子的成长信息属于高度敏感的个人信息,我们深知这一点。我们承诺:
            以最小必要为原则收集信息,本地存储优先,绝不用孩子的数据做广告或对外出售。
          </p>
        </Section>

        <Section title="一、适用范围">
          <p>本政策适用于你通过手机网页、小程序、App 及其他终端使用本产品时的全部场景。</p>
        </Section>

        <Section title="二、我们收集的信息">
          <List
            items={[
              "账号信息:当前阶段使用本机生成的匿名标识,不需要手机号;后续如开放登录,再另行告知",
              "孩子信息:昵称、性别、出生年月(用于成长阶段判断与里程碑内容);我们不收集精确生日",
              "你输入的内容:行为解码问答中的描述、关系自评结果、互动建议的反馈等",
              "可选信息:你自愿填写的孩子原话",
            ]}
          />
          <p className="mt-3">使用过程中产生的信息:</p>
          <List
            items={[
              "使用情况:问答次数与时间,用于额度控制与产品改进",
              "技术信息:为保障服务稳定所必需的基础日志(不含你输入的具体内容)",
            ]}
          />
          <p className="mt-3">
            孩子的出生年月与成长记录属于敏感个人信息。我们遵循&quot;最小必要&quot;原则,仅在你
            明确授权且为实现功能所必需的范围内处理。
          </p>
        </Section>

        <Section title="三、信息的使用目的">
          <List
            items={[
              "提供核心功能:行为解码、心路历程记录",
              "生成属于你的内容:心路历程卡片、后续的成长叙事内容",
              "产品改进与安全防护:脱敏后的统计、异常使用监测",
              "法律要求的其他情形",
            ]}
          />
          <p className="mt-3">
            我们不会将孩子的数据用于广告推送、向第三方出售,或用于与本产品无关的商业目的。
            这个承诺长期有效,也写在产品里显眼的位置。
          </p>
        </Section>

        <Section title="四、信息的存储">
          <List
            items={[
              "你的记录存放在本产品的服务端数据库中,传输过程使用加密通道",
              "保留期限:账号存续期间为你保留全部记录;注销后立即删除,不保留副本",
              "服务器部署于境内;如未来涉及跨境传输,会另行告知并取得你的同意",
            ]}
          />
        </Section>

        <Section title="五、儿童个人信息的特别保护">
          <List
            items={[
              "本产品面向孩子的父母或监护人,请你确认自己具备监护人身份",
              "仅收集实现功能所必需的孩子信息,不收集精确生日、照片、位置",
              "你可以随时查看、导出或删除孩子的信息(见第七条)",
              "如发现未经监护人同意收集了儿童信息,我们会立即删除",
              "产品不向未成年人提供独立注册与使用入口",
            ]}
          />
        </Section>

        <Section title="六、信息的共享与委托处理">
          <List
            items={[
              "我们不出售你的个人信息",
              "为生成行为解读,你输入的文字会发送给 AI 模型服务商处理,仅在必要范围内提供,并通过协议约束其保密义务",
              "在法律法规要求,或为维护你及他人合法权益所必需时,我们可能依法提供相关信息",
            ]}
          />
        </Section>

        <Section title="七、你的权利(隐私中心)">
          <p>你可以通过「我的」页面的「隐私中心」行使以下权利:</p>
          <List
            items={[
              "查询与更正:查看并修改你保存的信息",
              "复制与下载:一键导出全部数据(结构化 JSON;心路历程 PDF 画册后续支持)",
              "删除:删除单条记录,或一键清空全部输入数据",
              "撤回同意:撤回后不再继续处理,不影响撤回前已进行的处理",
              "注销账号:注销后数据立即删除,你导出的文件仍然在你手里",
              "投诉与咨询:对处理方式有疑问或不满,可以联系我们",
            ]}
          />
        </Section>

        <Section title="八、信息安全措施">
          <List
            items={[
              "传输与存储均采用加密技术",
              "访问权限最小化,内部人员仅在必要场景下接触数据",
              "定期进行安全自查,发现风险及时处置",
            ]}
          />
        </Section>

        <Section title="九、政策的更新">
          <List
            items={[
              "政策更新时会标注版本号与生效日期",
              "重大变更(处理目的、敏感信息处理方式、你的主要权利等)会重新征求你的同意",
              "你可以在「我的」页面随时查看最新版本",
            ]}
          />
        </Section>

        <Section title="十、联系我们">
          <p>
            如你对本政策或个人信息处理有任何疑问、意见或投诉,请联系:
            邮箱
            <a
              href="mailto:support@example.com"
              className="mx-1 text-moss-deep underline underline-offset-2"
            >
              support@example.com
            </a>
            。我们会在收到请求后及时处理。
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
