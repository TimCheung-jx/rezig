# AGENTS.md · Rezig 睿泽

这是一个 AI 育儿产品项目。产品面向孩子的父母,核心是"帮爸妈理解孩子行为背后在想什么"。工作目录里的 Markdown 文档是产品的设计来源,代码必须与之一致。

## 一、必读文档

| 文件 | 内容 |
|---|---|
| `DESIGN.md` | 视觉设计系统 v0.1「高山冷光」:色板、语义映射、字体、圆角、动效、无障碍(与代码一致) |
| `README.md` | 本地启动、环境变量、目录结构、接口说明 |

> 本仓库只包含代码与设计系统。产品蓝图、竞品调研、协议草案、内容库素材等
> 属于产品文档,不在开源范围内;已定稿的协议正文以页面形式存在于
> `app/privacy` 与 `app/terms`。

## 二、产品红线(任何情况下都不能违反)

1. **AI 输出只给可能性,不给结论**。使用"可能""大致""有的孩子"等表述,禁止下诊断性判断
2. **不诊断、不贴标签**。禁止出现"多动症""抑郁症""自闭症""有病"等诊断性词汇
3. **危险信号必须引导就医**。涉及自伤、长期情绪退缩、发育明显滞后等情形时,不做行为解读,直接建议寻求专业帮助
4. **信息不足必须追问**,不硬答
5. **不制造焦虑**。不使用恐吓式、比较式文案("别的孩子都会了"之类)
6. **隐私最小化**:孩子信息只收集到"出生年月",禁止精确生日;不收集与功能无关的信息
7. **不锁用户数据**:记录可导出、可删除、账号可注销;用户已产生的内容永远可查看
8. **数据不用于广告或推荐**,不对外出售
9. **密钥只在服务端**。AI 服务密钥、数据库密钥不得出现在前端代码、提交记录或日志中
10. **心理学引用要准确**。引用具体理论或人名时必须正确(例:情感标注出自戈特曼的情绪教练与丹尼尔·西格尔,不是罗杰斯)

## 三、工程约定

- 技术栈:Next.js(App Router)+ TypeScript + Tailwind CSS;包管理用 pnpm
- 所有 AI 调用走服务端接口,前端只调自己的后端
- AI 返回内容一律按结构化 JSON 解析后再渲染;渲染文本必须转义,禁止直接注入 HTML
- 关键接口要有输入校验(如 zod),错误信息对用户友好、对日志详细
- 支付、登录、数据删除等敏感操作必须校验归属(用户只能操作自己的数据)
- 涉及 AI 调用的接口要做限流与额度校验
- 提交前运行:`pnpm lint` 与 `pnpm test`(有测试时);保证 `pnpm dev` 能正常启动
- 不要提交 `.env*`、数据库文件、密钥、证书

## 四、UI 与文案

- 视觉方向:按 `DESIGN.md`「高山冷光 / Alpine Cold Light」——**暗色优先、中文优先、单强调色**。夜蓝 `#0A1729` 打底、冰川青 `#82E5E0` 是唯一强调色;朱砂只用于错误、日出金只用于警告(面积纪律 90/8/2)
- 组件规矩:标题宋体、正文黑体、行高 1.75;圆角 6/10/16/24,**圆形只给同心弧母题**;卡片无投影;青底必须配深色字
- **文档 / 报告密集型页面用亮色**(协议页、用量统计页),其余界面暗色为主
- 避免倒计时式催促;不要新增第二种强调色或装饰性插画
- 面向家长,用日常语言,不堆砌专业术语;必要时用一句大白话解释术语
- 空状态、错误状态都要有人情味,不暴露技术细节

## 五、工作方式

- 一次只做一个步骤,做完自测再进入下一步
- 每完成一个步骤,用该步骤的验证方式实测一遍,把结果写进对话
- 遇到与本文件冲突的需求,先停下来问,不要自行改变产品红线

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
