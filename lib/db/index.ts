import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";

import Database from "better-sqlite3";

/**
 * Rezig 睿泽 · 数据层(SQLite)
 *
 * 隐私红线(见 AGENTS.md):
 *   - 孩子的年龄只记录到「出生年月」:birth_year + birth_month,不存出生日
 *   - 注销/清空时级联删除全部记录(依赖 PRAGMA foreign_keys = ON)
 *
 * 迁移规则:新增表或字段时,在 MIGRATIONS 数组**末尾追加**一条语句,
 * 不要修改已经应用过的语句(否则已有数据库不会更新)。
 */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE IF NOT EXISTS users (
    id         TEXT PRIMARY KEY,
    anon_key   TEXT NOT NULL UNIQUE,
    phone      TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS children (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    nickname    TEXT NOT NULL,
    birth_year  INTEGER NOT NULL,
    birth_month INTEGER NOT NULL CHECK (birth_month BETWEEN 1 AND 12),
    gender      TEXT,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_children_user ON children(user_id);

  CREATE TABLE IF NOT EXISTS decodes (
    id            TEXT PRIMARY KEY,
    user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    child_id      TEXT REFERENCES children(id) ON DELETE SET NULL,
    behavior_text TEXT NOT NULL,
    result_json   TEXT NOT NULL,
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_decodes_user_time ON decodes(user_id, created_at);

  CREATE TABLE IF NOT EXISTS cards (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    child_id    TEXT REFERENCES children(id) ON DELETE SET NULL,
    confusion   TEXT NOT NULL,
    tags        TEXT NOT NULL DEFAULT '[]',
    insight     TEXT,
    child_quote TEXT,
    audience    TEXT NOT NULL DEFAULT 'private',
    occurred_on TEXT NOT NULL,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_cards_user_time ON cards(user_id, occurred_on);
  `,
  // 卡片增加主题字段,用于"主题聚合"视图
  `ALTER TABLE cards ADD COLUMN theme TEXT;`,
  // 卡片与生成它的那条提问记录关联,便于"删除单条记录"时一起删干净
  `ALTER TABLE cards ADD COLUMN decode_id TEXT;`,
  // 用量与成本记账(Step 7):只存 token 数与预估费用,不存 IP、不存家长输入的内容
  `
  CREATE TABLE IF NOT EXISTS ai_usage (
    id                TEXT PRIMARY KEY,
    user_id           TEXT REFERENCES users(id) ON DELETE SET NULL,
    kind              TEXT NOT NULL DEFAULT 'decode',
    model             TEXT,
    prompt_tokens     INTEGER NOT NULL DEFAULT 0,
    completion_tokens INTEGER NOT NULL DEFAULT 0,
    total_tokens      INTEGER NOT NULL DEFAULT 0,
    cost_cents        REAL NOT NULL DEFAULT 0,
    status            TEXT NOT NULL DEFAULT 'ok',
    created_at        TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_usage_created ON ai_usage(created_at);
  CREATE INDEX IF NOT EXISTS idx_usage_user_created ON ai_usage(user_id, created_at);
  `,
];

function resolveDatabaseFile(url: string): string {
  const raw = url.startsWith("file:") ? url.slice("file:".length) : url;
  return path.isAbsolute(raw) ? raw : path.join(process.cwd(), raw);
}

/** 应用尚未执行的迁移(可重复调用,已应用的会跳过) */
function applyMigrations(database: Database.Database): void {
  database.exec(
    `CREATE TABLE IF NOT EXISTS _migrations (
       id         INTEGER PRIMARY KEY,
       applied_at TEXT NOT NULL DEFAULT (datetime('now'))
     );`,
  );
  const applied = new Set(
    database
      .prepare("SELECT id FROM _migrations")
      .all()
      .map((row) => (row as { id: number }).id),
  );
  MIGRATIONS.forEach((sql, index) => {
    if (applied.has(index)) return;
    database.transaction(() => {
      database.exec(sql);
      database.prepare("INSERT INTO _migrations (id) VALUES (?)").run(index);
    })();
  });
}

function openDatabase(): Database.Database {
  const file = resolveDatabaseFile(
    process.env.DATABASE_URL ?? "file:./data/app.db",
  );
  mkdirSync(path.dirname(file), { recursive: true });

  const database = new Database(file);
  database.pragma("journal_mode = WAL");
  // 级联删除依赖这个开关,必须在每个连接上开启
  database.pragma("foreign_keys = ON");
  applyMigrations(database);
  return database;
}

// 开发模式下模块会被重复求值,用全局单例避免连接泄漏
const globalForDb = globalThis as unknown as { __prmDb?: Database.Database };

const dbInstance: Database.Database =
  globalForDb.__prmDb ?? (globalForDb.__prmDb = openDatabase());

// 开发模式热更新时模块会重新求值,这里再确认一次迁移已应用
applyMigrations(dbInstance);

export const db: Database.Database = dbInstance;

export type Audience = "private" | "for_child";

export interface UserRow {
  id: string;
  anon_key: string;
  phone: string | null;
  created_at: string;
}

export interface ChildRow {
  id: string;
  user_id: string;
  nickname: string;
  birth_year: number;
  birth_month: number;
  gender: string | null;
  created_at: string;
}

export interface DecodeRow {
  id: string;
  user_id: string;
  child_id: string | null;
  behavior_text: string;
  result_json: string;
  created_at: string;
}

export interface CardRow {
  id: string;
  user_id: string;
  child_id: string | null;
  decode_id: string | null;
  confusion: string;
  tags: string;
  theme: string | null;
  insight: string | null;
  child_quote: string | null;
  audience: Audience;
  occurred_on: string;
  created_at: string;
}

export function createUser(anonKey: string, phone?: string): UserRow {
  const id = randomUUID();
  db.prepare("INSERT INTO users (id, anon_key, phone) VALUES (?, ?, ?)").run(
    id,
    anonKey,
    phone ?? null,
  );
  return db.prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow;
}

export function findUserByAnonKey(anonKey: string): UserRow | undefined {
  return db.prepare("SELECT * FROM users WHERE anon_key = ?").get(anonKey) as
    | UserRow
    | undefined;
}

export function createChild(input: {
  userId: string;
  nickname: string;
  birthYear: number;
  birthMonth: number;
  gender?: string;
}): ChildRow {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO children (id, user_id, nickname, birth_year, birth_month, gender)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.userId,
    input.nickname,
    input.birthYear,
    input.birthMonth,
    input.gender ?? null,
  );
  return db.prepare("SELECT * FROM children WHERE id = ?").get(id) as ChildRow;
}

export function createDecode(input: {
  userId: string;
  childId?: string;
  behaviorText: string;
  result: unknown;
}): DecodeRow {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO decodes (id, user_id, child_id, behavior_text, result_json)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.userId,
    input.childId ?? null,
    input.behaviorText,
    JSON.stringify(input.result),
  );
  return db.prepare("SELECT * FROM decodes WHERE id = ?").get(id) as DecodeRow;
}

export function createCard(input: {
  userId: string;
  childId?: string;
  decodeId?: string;
  confusion: string;
  tags: string[];
  insight?: string;
  childQuote?: string;
  audience?: Audience;
  theme?: string;
  occurredOn?: string;
}): CardRow {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO cards (id, user_id, child_id, decode_id, confusion, tags, theme, insight, child_quote, audience, occurred_on)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.userId,
    input.childId ?? null,
    input.decodeId ?? null,
    input.confusion,
    JSON.stringify(input.tags),
    input.theme ?? null,
    input.insight ?? null,
    input.childQuote ?? null,
    input.audience ?? "private",
    input.occurredOn ?? new Date().toISOString().slice(0, 10),
  );
  return db.prepare("SELECT * FROM cards WHERE id = ?").get(id) as CardRow;
}

/** 按时间倒序列出某个用户的全部卡片 */
export function listCards(userId: string): CardRow[] {
  return db
    .prepare(
      `SELECT * FROM cards
       WHERE user_id = ?
       ORDER BY occurred_on DESC, created_at DESC`,
    )
    .all(userId) as CardRow[];
}

export function findCard(id: string): CardRow | undefined {
  return db.prepare("SELECT * FROM cards WHERE id = ?").get(id) as
    | CardRow
    | undefined;
}

/** 更新卡片(归属标签、孩子的原话) */
export function updateCard(input: {
  id: string;
  userId: string;
  audience?: Audience;
  childQuote?: string | null;
}): CardRow | undefined {
  const card = findCard(input.id);
  // 归属校验:只能改自己的卡片
  if (!card || card.user_id !== input.userId) return undefined;
  db.prepare(
    `UPDATE cards SET audience = ?, child_quote = ? WHERE id = ?`,
  ).run(
    input.audience ?? card.audience,
    input.childQuote === undefined ? card.child_quote : input.childQuote,
    input.id,
  );
  return findCard(input.id);
}

/** 删除单张卡片,返回是否真的删掉了(含归属校验) */
export function deleteCard(input: { id: string; userId: string }): boolean {
  const card = findCard(input.id);
  if (!card || card.user_id !== input.userId) return false;
  db.prepare("DELETE FROM cards WHERE id = ?").run(input.id);
  return true;
}

/** 注销账号:级联删除该用户的全部数据(隐私红线第 7 条) */
export function deleteUser(userId: string): void {
  db.prepare("DELETE FROM users WHERE id = ?").run(userId);
}

export function countUserRows(userId: string): {
  children: number;
  decodes: number;
  cards: number;
} {
  const count = (table: string) =>
    (
      db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`).get(
        userId,
      ) as { n: number }
    ).n;
  return {
    children: count("children"),
    decodes: count("decodes"),
    cards: count("cards"),
  };
}

/** 列出孩子的档案(用于数据导出) */
export function listChildren(userId: string): ChildRow[] {
  return db
    .prepare(`SELECT * FROM children WHERE user_id = ? ORDER BY created_at`)
    .all(userId) as ChildRow[];
}

/** 列出全部提问记录(用于数据导出) */
export function listDecodes(userId: string): DecodeRow[] {
  return db
    .prepare(`SELECT * FROM decodes WHERE user_id = ? ORDER BY created_at`)
    .all(userId) as DecodeRow[];
}

/** 列出提问记录的摘要(用于隐私中心逐条查看与删除) */
export function listDecodeRecords(
  userId: string,
): Array<{ id: string; behavior_text: string; created_at: string }> {
  return db
    .prepare(
      `SELECT id, behavior_text, created_at FROM decodes
       WHERE user_id = ?
       ORDER BY created_at DESC`,
    )
    .all(userId) as Array<{
    id: string;
    behavior_text: string;
    created_at: string;
  }>;
}

/**
 * 删除单条提问记录,连同它自动生成的那张卡片。
 * 卡片没有 decode_id(老数据或人工补录)时不会误删。
 */
export function deleteDecodeRecord(input: {
  id: string;
  userId: string;
}): { deleted: boolean; cardsDeleted: number } {
  const row = db
    .prepare("SELECT id, user_id FROM decodes WHERE id = ?")
    .get(input.id) as { id: string; user_id: string } | undefined;
  // 不属于该用户的记录一律当作不存在,避免暴露信息
  if (!row || row.user_id !== input.userId) {
    return { deleted: false, cardsDeleted: 0 };
  }

  return db.transaction(() => {
    const cards = db
      .prepare("DELETE FROM cards WHERE user_id = ? AND decode_id = ?")
      .run(input.userId, input.id).changes;
    db.prepare("DELETE FROM decodes WHERE id = ?").run(input.id);
    return { deleted: true, cardsDeleted: cards };
  })();
}

/** 清空该用户输入过的内容(提问记录与卡片),保留孩子档案 */
export function clearUserInputs(userId: string): {
  decodes: number;
  cards: number;
} {
  return db.transaction(() => {
    const cards = db
      .prepare("DELETE FROM cards WHERE user_id = ?")
      .run(userId).changes;
    const decodes = db
      .prepare("DELETE FROM decodes WHERE user_id = ?")
      .run(userId).changes;
    return { decodes, cards };
  })();
}
