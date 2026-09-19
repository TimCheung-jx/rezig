# Rezig 睿泽

一个帮父母读懂孩子行为的 AI 助手。你描述一个具体的行为,它给出**几种可能的解释**、所处的发展阶段、以及"先别做什么、可以试试什么"。

> 它不是医疗或心理咨询服务,不做诊断。孩子出现自伤、持续情绪退缩、发育明显滞后等情况时,它会跳过行为解读,直接建议寻求专业帮助。

## 技术栈

Next.js(App Router)+ TypeScript + Tailwind CSS + SQLite(better-sqlite3),包管理用 pnpm。

## 快速开始

```bash
pnpm install
cp .env.example .env     # 填入你自己的模型服务密钥
pnpm dev
```

打开 <http://localhost:3000>。数据库会自动创建在 `data/app.db`(已被 git 忽略)。

## 环境变量

| 变量 | 说明 |
|---|---|
| `AI_API_KEY` | 模型服务密钥,**只在服务端使用**,禁止提交或写进前端 |
| `AI_BASE_URL` | 模型服务地址(默认 DeepSeek) |
| `AI_MODEL` | 模型名称 |
| `DATABASE_URL` | SQLite 路径,默认 `file:./data/app.db` |
| `DAILY_QUESTION_LIMIT` | 每个用户每天最多问几次(默认 25) |
| `MONTHLY_BUDGET_CENTS` | 每月成本上限,单位分(默认 30000 = 300 元) |
| `AI_PRICE_IN_PER_MTOK_CENTS` / `AI_PRICE_OUT_PER_MTOK_CENTS` | 模型单价,单位分 / 百万 token |
| `RATE_LIMIT_PER_MINUTE` / `RATE_LIMIT_PER_IP_PER_MINUTE` | 每分钟请求上限 |
| `ADMIN_TOKEN` | `/usage` 统计页口令,**上线前必须设置** |

## 目录结构

```
app/          页面与服务端接口(App Router)
components/   UI 组件
lib/          业务逻辑:提示词、模型调用、行为解码器、数据层、额度与成本
scripts/      验证脚本(接口自检与 Playwright 端到端)
public/       静态资源
```

## 接口一览

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/v1/decodes` | 行为解码(核心接口) |
| GET | `/api/v1/cards` | 读取本人的心路历程卡片 |
| PATCH / DELETE | `/api/v1/cards/{id}` | 编辑 / 删除卡片 |
| GET / DELETE | `/api/v1/account` | 账号概况 / 注销(级联删除) |
| GET | `/api/v1/account/export` | 导出全部数据(JSON 文件) |
| GET / DELETE | `/api/v1/records` | 输入记录列表 / 一键清空 |
| DELETE | `/api/v1/records/{id}` | 删除单条记录 |
| GET | `/api/v1/usage` | 用量与成本统计(需 `ADMIN_TOKEN`) |

所有涉及个人数据的接口都做归属校验:换个身份标识既改不了也删不掉别人的内容。

## 设计系统

界面按 `DESIGN.md`「高山冷光 / Alpine Cold Light」实现:**暗色优先、中文优先、单强调色** —— 夜蓝打底、冰川青作唯一强调色,朱砂与日出金只在错误与警告时出现。协议页与统计页这类长文本 / 报表场景用亮色模式。

设计 token 全部在 `app/globals.css`,品牌标志取自开源图标库 Lucide Lab(见 `LICENSES/`)。

## 安全设计

- 密钥只在服务端;前端只调自己的后端接口
- 模型输出按结构化 JSON 解析、校验后才渲染
- 危险信号在**本地**先拦截,不调用模型
- 输出中出现诊断性词汇会被拦截并报错
- 额度、限流与预算熔断都拦在调用模型之前
- 记账表只存 token 数与预估费用,不存用户输入内容、不存 IP

## 验证

```bash
pnpm decoder:verify   # 解码器红线(需真实模型调用)
pnpm cards:verify     # 心路历程接口
pnpm account:verify   # 导出 / 删除 / 清空 / 注销
pnpm quota:verify     # 每日额度
pnpm ratelimit:verify # 接口限流(零模型成本)
pnpm fuse:verify      # 预算熔断
pnpm e2e:step4        # 界面端到端(需先启动 pnpm dev)
```

## 许可

代码以 **MIT** 许可开源,见 `LICENSE`。
品牌标志来自 [Lucide Lab](https://github.com/lucide-icons/lucide-lab)(ISC 许可),许可见 `LICENSES/lucide-lab.txt`。
