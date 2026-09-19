"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import AppBar from "@/components/AppBar";
import BottomNav from "@/components/BottomNav";
import { LogoTile } from "@/components/Logo";
import { STORAGE_KEYS, useStoredString } from "@/lib/client/local";

interface Card {
  id: string;
  confusion: string;
  tags: string[];
  theme: string | null;
  insight: string | null;
  childQuote: string | null;
  audience: "private" | "for_child";
  occurredOn: string;
  createdAt: string;
}

type View = "timeline" | "theme";

const THEME_ORDER = [
  "恐惧与焦虑",
  "社交与同伴",
  "自我认知与情绪表达",
  "家庭关系",
  "习惯与自理",
  "语言与认知",
  "入学与适应",
  "健康与安全",
];

export default function HistoryPage() {
  const [anonKey] = useStoredString(STORAGE_KEYS.anonKey, "");
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<View>("timeline");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    // 还没有匿名标识(家长还没提过问)时不需要请求,空状态由下方派生值处理
    if (!anonKey) return;
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch(
          `/api/v1/cards?anonKey=${encodeURIComponent(anonKey)}`,
        );
        const body = await response.json().catch(() => null);
        if (!cancelled) setCards(body?.data ?? []);
      } catch {
        if (!cancelled) setCards([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [anonKey, reloadToken]);

  const reload = useCallback(() => setReloadToken((n) => n + 1), []);
  // 只有确实在等接口返回时才显示"正在读取"
  const showLoading = Boolean(anonKey) && loading;

  return (
    <div className="app-shell">
      <AppBar
        title="心路历程"
        subtitle={cards.length > 0 ? `共 ${cards.length} 张卡片` : undefined}
      />
      <main className="app-main">
        <h1 className="hand-title mt-3">你和孩子之间的记录</h1>
        <p className="mt-2 text-[13px] leading-relaxed text-ink/60">
          每次提问都会自动留下一张卡片,不需要你手动记录。
        </p>

        {showLoading ? (
          <p className="mt-10 animate-pulse text-sm text-ink/50">正在读取…</p>
        ) : cards.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            <div className="segmented mt-5">
              <TabButton
                active={view === "timeline"}
                onClick={() => setView("timeline")}
              >
                时间线
              </TabButton>
              <TabButton
                active={view === "theme"}
                onClick={() => setView("theme")}
              >
                按主题
              </TabButton>
            </div>

            {view === "timeline" ? (
              <div className="mt-4 space-y-3">
                {cards.map((card) => (
                  <CardItem
                    key={card.id}
                    card={card}
                    anonKey={anonKey}
                    expanded={expandedId === card.id}
                    onToggle={() =>
                      setExpandedId(expandedId === card.id ? null : card.id)
                    }
                    onChanged={reload}
                  />
                ))}
              </div>
            ) : (
              <div className="mt-5 space-y-7">
                {groupByTheme(cards).map(([theme, items]) => (
                  <section key={theme}>
                    <h2 className="app-list-title !mt-0 !ml-1">
                      {theme} · {items.length}
                    </h2>
                    <div className="mt-3 space-y-3">
                      {items.map((card) => (
                        <CardItem
                          key={card.id}
                          card={card}
                          anonKey={anonKey}
                          expanded={expandedId === card.id}
                          onToggle={() =>
                            setExpandedId(
                              expandedId === card.id ? null : card.id,
                            )
                          }
                          onChanged={reload}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </>
        )}
      </main>
      <BottomNav />
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-active={active}
      className="segmented-item"
    >
      {children}
    </button>
  );
}

function CardItem({
  card,
  anonKey,
  expanded,
  onToggle,
  onChanged,
}: {
  card: Card;
  anonKey: string;
  expanded: boolean;
  onToggle: () => void;
  onChanged: () => void;
}) {
  const [audience, setAudience] = useState(card.audience);
  const [childQuote, setChildQuote] = useState(card.childQuote ?? "");
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/cards/${card.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          anonKey,
          audience,
          childQuote: childQuote.trim() || null,
        }),
      });
      if (!response.ok) throw new Error("save failed");
      onChanged();
      onToggle();
    } catch {
      setError("没能保存,请稍后再试。");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    setSaving(true);
    setError("");
    try {
      const response = await fetch(
        `/api/v1/cards/${card.id}?anonKey=${encodeURIComponent(anonKey)}`,
        { method: "DELETE" },
      );
      if (!response.ok) throw new Error("delete failed");
      onChanged();
    } catch {
      setError("没能删除,请稍后再试。");
    } finally {
      setSaving(false);
      setConfirmingDelete(false);
    }
  }

  return (
    <article className="wc-card p-4">
      <button type="button" onClick={onToggle} className="w-full text-left">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-xs text-ink/45">
            {formatDate(card.occurredOn)}
          </span>
          <div className="flex flex-wrap justify-end gap-1">
            {card.tags.map((tag) => (
              <span
                key={tag}
                className={`wc-sticker ${themeTagClass(card.theme)}`}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        {card.insight ? (
          <p className="book-quote mt-2.5 text-[15px] text-ink/90">
            「{card.insight}」
          </p>
        ) : null}

        <p
          className={`mt-2 text-sm leading-relaxed text-ink/60 ${
            expanded ? "" : "line-clamp-2"
          }`}
        >
          {card.confusion}
        </p>
      </button>

      {expanded ? (
        <div className="wc-rule mt-4 space-y-4 pt-4">
          {card.childQuote ? (
            <div>
              <p className="text-xs tracking-widest text-ink/45">孩子的原话</p>
              <p className="mt-2 text-sm leading-relaxed text-ink/85">
                「{card.childQuote}」
              </p>
            </div>
          ) : null}

          <div>
            <p className="text-xs tracking-widest text-ink/45">这张卡片</p>
            <div className="segmented mt-2 text-xs">
              <TabButton
                active={audience === "private"}
                onClick={() => setAudience("private")}
              >
                只是我此刻的困惑
              </TabButton>
              <TabButton
                active={audience === "for_child"}
                onClick={() => setAudience("for_child")}
              >
                以后想给孩子看
              </TabButton>
            </div>
          </div>

          <label className="block">
            <span className="text-xs tracking-widest text-ink/45">
              孩子的原话(选填)
            </span>
            <input
              value={childQuote}
              onChange={(event) => setChildQuote(event.target.value)}
              placeholder="孩子说过的原话,以后会是最珍贵的一句"
              className="wc-field mt-2"
            />
          </label>

          {error ? (
            <p className="text-xs text-danger">{error}</p>
          ) : null}

          <div className="flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving}
              className="wc-btn px-4 py-2 text-xs"
            >
              保存
            </button>
            <button
              type="button"
              onClick={onToggle}
              className="text-ink/45"
            >
              收起
            </button>
            <span className="flex-1" />
            {confirmingDelete ? (
              <>
                <span className="text-ink/50">确定删除?</span>
                <button
                  type="button"
                  onClick={() => void remove()}
                  disabled={saving}
                  className="text-danger"
                >
                  删除
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="text-ink/45"
                >
                  取消
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="text-ink/40"
              >
                删除这张
              </button>
            )}
          </div>
        </div>
      ) : null}
    </article>
  );
}

function EmptyState() {
  return (
    <div className="wc-card mt-6 p-6 text-center">
      <LogoTile className="mx-auto h-14 w-14" />
      <p className="text-sm leading-relaxed text-ink/75">
        这里还是空的。回到问答页问一个问题,就会自动留下第一张卡片。
      </p>
      <Link
        href="/"
        className="wc-btn mt-5 px-5 py-2.5 text-sm"
      >
        去问一个问题
      </Link>
    </div>
  );
}

function groupByTheme(cards: Card[]): [string, Card[]][] {
  const groups = new Map<string, Card[]>();
  for (const card of cards) {
    const theme = card.theme?.trim() || "其他";
    const list = groups.get(theme) ?? [];
    list.push(card);
    groups.set(theme, list);
  }
  return [...groups.entries()].sort(([a], [b]) => {
    const indexA = THEME_ORDER.indexOf(a);
    const indexB = THEME_ORDER.indexOf(b);
    return (indexA === -1 ? 99 : indexA) - (indexB === -1 ? 99 : indexB);
  });
}

/** 8 类主题各配一种浅底色,让时间线一眼能分出主题 */
function themeTagClass(theme: string | null): string {
  const index = THEME_ORDER.indexOf(theme?.trim() ?? "");
  return index === -1 ? "tag-2" : `tag-${index + 1}`;
}

function formatDate(value: string): string {
  const [year, month, day] = value.slice(0, 10).split("-");
  if (!year || !month || !day) return value;
  return `${Number(month)} 月 ${Number(day)} 日`;
}
