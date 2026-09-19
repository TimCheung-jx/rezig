/**
 * 大模型调用(服务端专用)
 *
 * 红线:AI_API_KEY 只在服务端使用,不得出现在任何前端代码里。
 */

const DEFAULT_BASE_URL = "https://api.deepseek.com";
const DEFAULT_MODEL = "deepseek-chat";
const REQUEST_TIMEOUT_MS = 60_000;

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export class AiConfigError extends Error {}
export class AiRequestError extends Error {}

export interface ChatOptions {
  json?: boolean;
  temperature?: number;
}

export interface ChatUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  /** 服务商没返回 usage 时用字符数估算,标记出来避免当成精确值用 */
  estimated: boolean;
}

export interface ChatResult {
  content: string;
  usage: ChatUsage;
  model: string;
}

export async function chat(
  messages: ChatMessage[],
  options: ChatOptions = {},
): Promise<ChatResult> {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    throw new AiConfigError("尚未配置 AI_API_KEY,请在 .env 中填写");
  }

  const baseUrl = (process.env.AI_BASE_URL ?? DEFAULT_BASE_URL).replace(
    /\/+$/,
    "",
  );
  const model = process.env.AI_MODEL ?? DEFAULT_MODEL;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: options.temperature ?? 0.6,
        ...(options.json ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      // 错误细节只用于服务端排查,不返回给用户
      const detail = await response.text().catch(() => "");
      throw new AiRequestError(
        `模型服务返回 ${response.status}: ${detail.slice(0, 200)}`,
      );
    }

    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
      usage?: {
        prompt_tokens?: number;
        completion_tokens?: number;
        total_tokens?: number;
      };
    };
    const content = data.choices?.[0]?.message?.content ?? "";
    return {
      content,
      usage: normalizeUsage(data.usage, messages, content),
      model,
    };
  } catch (error) {
    if (error instanceof AiRequestError || error instanceof AiConfigError) {
      throw error;
    }
    if (error instanceof Error && error.name === "AbortError") {
      throw new AiRequestError("模型服务响应超时");
    }
    throw new AiRequestError("模型服务暂时不可用");
  } finally {
    clearTimeout(timer);
  }
}

/**
 * token 用量用于成本统计:tokens 主要给运营看,不需要精确到个位。
 * 服务商没返回 usage 时按字符数估算(中文大致 1 字 ≈ 0.7 token)。
 */
function normalizeUsage(
  usage:
    | {
        prompt_tokens?: number;
        completion_tokens?: number;
        total_tokens?: number;
      }
    | undefined,
  messages: ChatMessage[],
  content: string,
): ChatUsage {
  const promptTokens = usage?.prompt_tokens;
  const completionTokens = usage?.completion_tokens;
  if (typeof promptTokens === "number" && typeof completionTokens === "number") {
    return {
      promptTokens,
      completionTokens,
      totalTokens: usage?.total_tokens ?? promptTokens + completionTokens,
      estimated: false,
    };
  }

  const promptChars = messages.reduce(
    (sum, message) => sum + message.content.length,
    0,
  );
  const estimatedPrompt = Math.ceil(promptChars * 0.7);
  const estimatedCompletion = Math.ceil(content.length * 0.7);
  return {
    promptTokens: estimatedPrompt,
    completionTokens: estimatedCompletion,
    totalTokens: estimatedPrompt + estimatedCompletion,
    estimated: true,
  };
}
