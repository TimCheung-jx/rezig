"use client";

import { useEffect, useRef, useState } from "react";

import AppBar from "@/components/AppBar";
import { CheckIcon, ChatIcon, JournalIcon, SendIcon } from "@/components/AppIcons";
import { Arcs, ThinkingArcs } from "@/components/Arcs";
import BottomNav from "@/components/BottomNav";
import { LogoTile } from "@/components/Logo";
import DecodeCard from "@/components/DecodeCard";
import type { DecodeResult } from "@/lib/decoder";
import {
  STORAGE_KEYS,
  createAnonKey,
  useStoredJson,
  useStoredString,
} from "@/lib/client/local";

type Message =
  | { id: string; role: "user"; text: string }
  | { id: string; role: "result"; result: DecodeResult }
  | { id: string; role: "error"; text: string };

const EMPTY_MESSAGES: Message[] = [];
const AGE_OPTIONS = Array.from({ length: 13 }, (_, year) => year);

export default function Home() {
  const [messages, setMessages] = useStoredJson<Message[]>(
    STORAGE_KEYS.conversation,
    EMPTY_MESSAGES,
  );
  const [ageYears, setAgeYears] = useStoredString(
    STORAGE_KEYS.childAgeYears,
    "",
  );
  const [anonKey, setAnonKey] = useStoredString(STORAGE_KEYS.anonKey, "");

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  // 今天还能问几次(只有快用完时才提示,平时不打扰)
  const [remaining, setRemaining] = useState<number | null>(null);
  const [pending, setPending] = useState<{
    behaviorText: string;
    context: string;
  } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  async function handleSubmit() {
    const text = input.trim();
    if (!text || loading) return;

    setInput("");
    setMessages([
      ...messages,
      { id: crypto.randomUUID(), role: "user", text },
    ]);
    setLoading(true);

    const behaviorText = pending?.behaviorText ?? text;
    const context = pending
      ? [pending.context, text].filter(Boolean).join("\n")
      : undefined;

    // 首次提问时生成匿名标识,之后固定不变(免登录)
    const key = anonKey || createAnonKey();
    if (!anonKey) setAnonKey(key);

    try {
      const response = await fetch("/api/v1/decodes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          behaviorText,
          childAgeMonths: ageYears === "" ? undefined : Number(ageYears) * 12,
          context,
          anonKey: key,
        }),
      });
      const body = await response.json().catch(() => null);

      if (!response.ok) {
        if (response.status === 429) setRemaining(0);
        setMessages([
          ...messages,
          { id: crypto.randomUUID(), role: "user", text },
          {
            id: crypto.randomUUID(),
            role: "error",
            text: friendlyError(response.status, body),
          },
        ]);
        return;
      }

      const result = body.data as DecodeResult;
      setRemaining(body?.meta?.quota?.remaining ?? null);
      setMessages([
        ...messages,
        { id: crypto.randomUUID(), role: "user", text },
        { id: crypto.randomUUID(), role: "result", result },
      ]);
      setPending(
        result.status === "need_more_info"
          ? { behaviorText, context: context ?? "" }
          : null,
      );
    } catch {
      setMessages([
        ...messages,
        { id: crypto.randomUUID(), role: "user", text },
        {
          id: crypto.randomUUID(),
          role: "error",
          text: "网络好像不太稳定,请检查连接后再试一次。刚才写的内容还在。",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app-shell">
      <AppBar
        title="Rezig 睿泽"
        subtitle="装在口袋里的儿童心理分析师"
        action={
          messages.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setMessages(EMPTY_MESSAGES);
                setPending(null);
              }}
              className="app-tap w-auto px-3 text-xs"
            >
              重新开始
            </button>
          ) : (
            <span className="h-10 w-4" />
          )
        }
      />
      <main className="app-main app-main-dock">
        {messages.length === 0 ? <Intro /> : null}

        <div className="space-y-5">
          {messages.map((message) => {
            if (message.role === "user") {
              return (
                <div key={message.id} className="flex justify-end">
                  <p className="max-w-[85%] rounded-[10px_10px_2px_10px] border border-moss/25 bg-moss/10 px-4 py-2.5 text-sm leading-relaxed text-ink/90">
                    {message.text}
                  </p>
                </div>
              );
            }
            if (message.role === "error") {
              return (
                <div
                  key={message.id}
                  className="wc-card wc-card-warm p-4 text-sm leading-relaxed text-ink/75"
                >
                  {message.text}
                </div>
              );
            }
            return <DecodeCard key={message.id} result={message.result} />;
          })}

          {loading ? (
            <div className="flex items-center gap-3">
              <ThinkingArcs className="h-6 w-6 text-moss" />
              <p className="text-sm text-ink/60">
                正在结合发展心理学想一想…
              </p>
            </div>
          ) : null}
          <div ref={endRef} />
        </div>
      </main>

      <div className="input-dock">
        <div className="mx-auto w-full max-w-md px-4 pt-2.5 pb-3">
          <div className="mb-2 flex items-center justify-between text-xs text-ink/50">
            <label className="flex items-center gap-2">
              孩子年龄(选填)
              <select
                value={ageYears}
                onChange={(event) => setAgeYears(event.target.value)}
                className="rounded-lg border border-ink/12 bg-card px-2 py-1 text-ink/80"
              >
                <option value="">暂不填写</option>
                {AGE_OPTIONS.map((year) => (
                  <option key={year} value={year}>
                    {year === 0 ? "不到 1 岁" : `${year} 岁`}
                  </option>
                ))}
              </select>
            </label>
            {remaining !== null && remaining <= 5 ? (
              <span className="text-ink/40">
                {remaining > 0
                  ? `今天还能问 ${remaining} 次`
                  : "今天先到这儿,明天再来"}
              </span>
            ) : null}
          </div>

          <div className="flex items-end gap-2">
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void handleSubmit();
                }
              }}
              rows={2}
              disabled={loading}
              placeholder={
                pending
                  ? "把上面那几件事补充一下…"
                  : "说说孩子最近让你困惑的一个行为…"
              }
              className="wc-field flex-1 resize-none disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={loading || input.trim().length === 0}
              aria-label="发送"
              className="send-button"
            >
              <SendIcon className="h-5 w-5" />
              <span className="sr-only">发送</span>
            </button>
          </div>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}

function Intro() {
  const capabilities = [
    {
      tone: "app-icon-moss",
      Icon: ChatIcon,
      title: "一起想孩子可能在经历什么",
      sub: "你说一个具体的行为,我给出两三个可能性,并说清依据",
    },
    {
      tone: "app-icon-clay",
      Icon: CheckIcon,
      title: "告诉你先别说什么、可以试试什么",
      sub: "都是能马上用上的具体做法,不讲空道理",
    },
    {
      tone: "app-icon-blue",
      Icon: JournalIcon,
      title: "把每次聊过的留下来",
      sub: "自动沉淀成「心路历程」卡片,以后能翻、能导出",
    },
  ];

  return (
    <div className="pt-2 pb-6">
      <div className="hero">
        <Arcs className="absolute -top-10 -right-14 h-56 w-56 text-moss" />
        <LogoTile className="h-16 w-16" />
        <p className="wc-kicker mt-4">你好</p>
        <h1 className="hand-title mt-2 text-[25px]">我是睿泽</h1>
        <p className="mt-3 text-[15px] leading-[1.9] text-ink/70">
          一个装在口袋里的 AI 育儿助手——帮你看懂孩子行为背后在想什么。
        </p>
      </div>

      <p className="app-list-title">我可以为你做</p>
      <div className="app-list">
        {capabilities.map((item) => (
          <div key={item.title} className="app-row">
            <span className={`app-icon ${item.tone}`}>
              <item.Icon className="h-5 w-5" />
            </span>
            <span className="flex-1">
              <span className="app-row-title block">{item.title}</span>
              <span className="app-row-sub block">{item.sub}</span>
            </span>
          </div>
        ))}
      </div>

      <p className="mt-5 px-1 text-[12.5px] leading-relaxed text-ink/50">
        想说的时候,直接把它写下来就行,不用组织语言;拿不准就少写一点,我会先问你几个问题。
      </p>
      <p className="mt-3 px-1 text-[12.5px] leading-relaxed text-ink/50">
        这里给的是可能性,不是诊断结论。遇到需要专业帮助的情况,我会直接建议你去医院或找心理咨询师。
      </p>
      <p className="mt-3 px-1 text-xs leading-relaxed text-ink/40">
        我们只收集必要的信息:孩子的出生年月,不收集精确生日。你的记录随时可以导出、删除,也可以注销账号。
      </p>

      <div className="wc-rule mt-6 pt-5">
        <p className="book-quote px-1 text-[13.5px] text-ink/60">
          Rezig 取自 Chenrezig——藏语里的观音菩萨,字面意为「慈悲注视之眼」。
        </p>
      </div>
    </div>
  );
}

function friendlyError(status: number, body: unknown): string {
  const error = (
    body as {
      error?: { message?: string; details?: { message?: string }[] };
    }
  )?.error;
  const detail = error?.details?.[0]?.message;
  if (status === 422) return detail ?? "请把孩子的行为描述得再具体一点。";
  // 额度和限流的文案由服务端给(服务端才知道是"今天到量了"还是"发得太快")
  if (status === 429) {
    return error?.message ?? "今天问得有点多,休息一会儿再来吧。";
  }
  if (status === 503) {
    return error?.message ?? "今天问的人有点多,晚一点再来试试。";
  }
  if (status === 502) return "解读服务暂时忙不过来,稍等一下再试。";
  if (status === 500) return "服务暂时出了点小状况,请稍后再试。";
  return "出了点小问题,请稍后再试。";
}
