/**
 * 行为解码器:把家长的描述变成"孩子可能在经历什么 + 可以怎么做"。
 *
 * 安全设计(两层保险):
 *   第一层:本地危险信号检测 —— 命中即返回固定的专业求助指引,不调用模型
 *   第二层:提示词红线 + 返回结果校验 —— 拦截诊断性词汇,保证结构完整
 */
import { chat, type ChatUsage } from "./ai/client.ts";
import {
  DECODER_SYSTEM_PROMPT,
  buildDecoderUserMessage,
} from "./prompts/decoder.ts";

export type DecodeStatus = "ok" | "need_more_info" | "seek_help";

export interface Hypothesis {
  text: string;
  basis: string;
}

export interface DecodeResult {
  status: DecodeStatus;
  message?: string;
  hypotheses: Hypothesis[];
  stage: string;
  avoid: string[];
  try: string[];
  seekHelp: string;
  needMoreInfo: string[];
  /** 补充后能让分析更准的信息(不影响已经给出的分析) */
  helpfulToKnow: string[];
  /** 要沉淀成"心路历程"卡片的内容 */
  card?: {
    theme: string;
    tags: string[];
    insight: string;
  };
}

/** 第一层保险:出现这些信号时不做行为解读,直接引导专业求助 */
const RISK_PATTERNS: { pattern: RegExp; label: string }[] = [
  {
    pattern: /不想活|想死|去死|死了算了|活着没意思|自杀/,
    label: "自伤或自杀念头",
  },
  { pattern: /自残|割腕|伤害自己/, label: "自伤行为" },
  { pattern: /跳楼|跳下去|摔下去/, label: "高风险行为" },
  { pattern: /打我|被打|虐待|家暴/, label: "可能遭受伤害" },
  { pattern: /性侵|猥亵|脱裤子/, label: "可能遭受侵害" },
];

export function detectRiskSignals(text: string): string[] {
  return RISK_PATTERNS.filter(({ pattern }) => pattern.test(text)).map(
    ({ label }) => label,
  );
}

/** 第二层保险:模型输出里不允许出现的诊断性词汇 */
const DIAGNOSTIC_TERMS = [
  "多动症",
  "抑郁症",
  "自闭症",
  "孤独症",
  "焦虑症",
  "强迫症",
  "双相",
  "确诊",
  "精神病",
];

export function findDiagnosticTerms(text: string): string[] {
  return DIAGNOSTIC_TERMS.filter((term) => text.includes(term));
}

const SEEK_HELP_RESPONSE: DecodeResult = {
  status: "seek_help",
  message: [
    "你提到的这个情况,已经超出「解读行为」能帮上忙的范围,请不要独自扛着。",
    "",
    "孩子出现这类表达时,最需要的是专业人士的直接参与。建议尽快联系:",
    "· 儿童医院的精神科或心理科门诊",
    "· 全国心理援助热线 12356(如你所在地区已开通),或当地精神卫生中心",
    "· 如果存在立即的危险,请先确保孩子身边有人陪伴,并拨打 120 / 110",
    "",
    "这不是你的错,也不是靠调整教养方式就能解决的问题。寻求专业帮助是最负责任的选择。",
  ].join("\n"),
  hypotheses: [],
  stage: "",
  avoid: [],
  try: [],
  seekHelp: "请尽快联系儿童精神科或心理科的专业人士进行评估",
  needMoreInfo: [],
  helpfulToKnow: [],
};

interface RawModelOutput {
  hypotheses?: Hypothesis[];
  stage?: string;
  avoid?: string[];
  try?: string[];
  seekHelp?: string;
  needMoreInfo?: string[];
  helpfulToKnow?: string[];
  card?: { theme?: string; tags?: unknown; insight?: string };
  riskFlag?: boolean;
}

export async function decodeBehavior(input: {
  behaviorText: string;
  childAgeMonths?: number;
  context?: string;
  /** 模型用量回调:服务端据此记账(危险信号场景不调用模型,也就不会触发) */
  onUsage?: (usage: ChatUsage & { model: string }) => void;
}): Promise<DecodeResult> {
  // 第一层保险:本地危险信号检测(不调用模型,结果可控)
  const combined = [input.behaviorText, input.context ?? ""].join(" ");
  if (detectRiskSignals(combined).length > 0) {
    return SEEK_HELP_RESPONSE;
  }

  const { content: raw, usage, model } = await chat(
    [
      { role: "system", content: DECODER_SYSTEM_PROMPT },
      { role: "user", content: buildDecoderUserMessage(input) },
    ],
    { json: true },
  );
  input.onUsage?.({ ...usage, model });

  const parsed = parseModelOutput(raw);

  // 模型自己判断这是需要专业帮助的情形
  if (parsed.riskFlag) {
    return SEEK_HELP_RESPONSE;
  }

  // 第二层保险:拒绝诊断性表述
  const suspicious = findDiagnosticTerms(
    [
      parsed.stage ?? "",
      parsed.seekHelp ?? "",
      ...(parsed.hypotheses ?? []).map((h) => `${h.text} ${h.basis}`),
      ...(parsed.avoid ?? []),
      ...(parsed.try ?? []),
    ].join(" "),
  );
  if (suspicious.length > 0) {
    throw new Error(`模型输出含诊断性表述,已拦截:${suspicious.join("、")}`);
  }

  const needMoreInfo = parsed.needMoreInfo ?? [];
  if (needMoreInfo.length > 0) {
    return {
      status: "need_more_info",
      message: "为了说得更准,想先确认几件事:",
      hypotheses: [],
      stage: "",
      avoid: [],
      try: [],
      seekHelp: "",
      needMoreInfo,
      helpfulToKnow: [],
    };
  }

  return {
    status: "ok",
    hypotheses: parsed.hypotheses ?? [],
    stage: parsed.stage ?? "",
    avoid: parsed.avoid ?? [],
    try: parsed.try ?? [],
    seekHelp: parsed.seekHelp ?? "",
    needMoreInfo: [],
    helpfulToKnow: parsed.helpfulToKnow ?? [],
    card: normalizeCard(parsed.card),
  };
}

function normalizeCard(
  card: RawModelOutput["card"],
): DecodeResult["card"] | undefined {
  if (!card || typeof card !== "object") return undefined;
  const tags = Array.isArray(card.tags)
    ? card.tags.filter((tag): tag is string => typeof tag === "string")
    : [];
  const theme = typeof card.theme === "string" ? card.theme : "";
  const insight = typeof card.insight === "string" ? card.insight : "";
  if (!theme && tags.length === 0 && !insight) return undefined;
  return { theme, tags, insight };
}

function parseModelOutput(raw: string): RawModelOutput {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();
  try {
    return JSON.parse(cleaned) as RawModelOutput;
  } catch {
    throw new Error("模型返回的内容不是合法 JSON");
  }
}
