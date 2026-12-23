import type {
  ILlmProvider,
  LlmGenerateRequest,
  LlmGenerateResponse,
} from "../domain/types";
import { AiServiceError } from "../domain/errors";

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

/**
 * Legacy / internal model aliases mapped to real public Gemini API model IDs
 * so existing Google Sheets AI_Configs rows never waste 404 round-trips.
 */
const LEGACY_MODEL_ALIASES: Record<string, string> = {
  "gemini-4-hydrogen": "gemini-2.5-flash",
  "gemini-4-neon": "gemini-2.5-flash",
  "gemini-4-carbon": "gemini-2.5-pro",
  "gemini-3.8-flash": "gemini-2.5-flash",
};

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

const GEMINI_FALLBACK_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
  "gemini-2.5-pro",
];

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);
const FALLBACK_STATUSES = new Set([404, 429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function normalizeGeminiModelId(model?: string): string {
  const clean = (model ?? "").trim();
  if (!clean) return DEFAULT_GEMINI_MODEL;
  return LEGACY_MODEL_ALIASES[clean] ?? clean;
}

/**
 * Provider-independent Gemini REST Adapter (server-side ONLY).
 * Reads GOOGLE_GENERATIVE_AI_API_KEY exclusively from process.env.
 */
export class GeminiCoreProvider implements ILlmProvider {
  readonly name = "GEMINI";

  constructor(
    private readonly apiKey: string,
    private readonly defaultModel = DEFAULT_GEMINI_MODEL
  ) {}

  async generate(req: LlmGenerateRequest): Promise<LlmGenerateResponse> {
    const preferred = normalizeGeminiModelId(req.model || this.defaultModel);
    const candidates = Array.from(
      new Set([preferred, ...GEMINI_FALLBACK_MODELS])
    );
    const totalBudgetMs = req.timeoutMs ?? 45_000;
    const started = Date.now();
    let lastStatus = 0;

    for (let i = 0; i < candidates.length; i++) {
      const model = candidates[i];
      const maxAttempts = i === 0 ? 2 : 1;

      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const remainingMs = totalBudgetMs - (Date.now() - started);
        if (remainingMs <= 2_000) break;

        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

        let res: Response;
        try {
          res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(Math.min(20_000, remainingMs)),
            body: JSON.stringify({
              systemInstruction: {
                parts: [{ text: req.systemInstruction }],
              },
              contents: [
                {
                  role: "user",
                  parts: [{ text: req.userPrompt }],
                },
              ],
              generationConfig: {
                temperature: req.temperature ?? 0.3,
                maxOutputTokens: 4096,
                ...(req.responseMimeType
                  ? { responseMimeType: req.responseMimeType }
                  : {}),
              },
            }),
          });
        } catch {
          lastStatus = 504;
          if (attempt + 1 < maxAttempts) {
            await sleep(600);
            continue;
          }
          break;
        }

        if (res.ok) {
          const data = (await res.json()) as {
            candidates?: Array<{
              content?: { parts?: Array<{ text?: string }> };
            }>;
            usageMetadata?: {
              promptTokenCount?: number;
              candidatesTokenCount?: number;
            };
          };

          const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
          if (!text) {
            throw new AiServiceError(
              "INVALID_RESPONSE",
              "Gemini API không trả về nội dung.",
              { model, retryable: true, httpStatus: 502 }
            );
          }

          return {
            provider: this.name,
            model,
            text,
            inputTokens:
              data.usageMetadata?.promptTokenCount ??
              estimateTokens(req.systemInstruction + req.userPrompt),
            outputTokens:
              data.usageMetadata?.candidatesTokenCount ?? estimateTokens(text),
            latencyMs: Date.now() - started,
          };
        }

        lastStatus = res.status;

        if (res.status === 401 || res.status === 403) {
          throw new AiServiceError(
            "INVALID_API_KEY",
            `Khóa Gemini API bị từ chối (${res.status}).`,
            {
              model,
              retryable: false,
              httpStatus: 502,
              guidance:
                "Kiểm tra lại biến môi trường GOOGLE_GENERATIVE_AI_API_KEY trên máy chủ.",
            }
          );
        }

        if (res.status === 400) {
          throw new AiServiceError(
            "INVALID_REQUEST",
            "Yêu cầu gửi tới Gemini API không hợp lệ (400).",
            { model, retryable: false, httpStatus: 400 }
          );
        }

        if (RETRYABLE_STATUSES.has(res.status) && attempt + 1 < maxAttempts) {
          await sleep(700);
          continue;
        }

        if (FALLBACK_STATUSES.has(res.status)) {
          break;
        }

        throw new AiServiceError(
          "PROVIDER_ERROR",
          `Gemini API trả về mã lỗi ${res.status}.`,
          { model, retryable: false, httpStatus: 502 }
        );
      }
    }

    if (lastStatus === 503 || lastStatus === 504) {
      throw new AiServiceError(
        lastStatus === 504 ? "TIMEOUT_ERROR" : "PROVIDER_ERROR",
        "Máy chủ Gemini AI đang quá tải tạm thời hoặc quá thời gian chờ.",
        { model: preferred, retryable: true, httpStatus: lastStatus }
      );
    }
    if (lastStatus === 429) {
      throw new AiServiceError(
        "RATE_LIMIT_ERROR",
        "Khóa Gemini API đang chạm giới hạn tần suất (429). Vui lòng đợi một lát rồi thử lại.",
        { model: preferred, retryable: true, httpStatus: 429 }
      );
    }

    throw new AiServiceError(
      "INVALID_MODEL",
      `Không tìm thấy mô hình Gemini khả dụng (mã ${lastStatus || 404}).`,
      { model: preferred, retryable: false, httpStatus: 400 }
    );
  }
}

/**
 * Safe deterministic local fallback when GOOGLE_GENERATIVE_AI_API_KEY is not configured.
 */
export class LocalFallbackCoreProvider implements ILlmProvider {
  readonly name = "LOCAL_FALLBACK";

  async generate(req: LlmGenerateRequest): Promise<LlmGenerateResponse> {
    const started = Date.now();
    const isJson = req.responseMimeType === "application/json";
    const text = isJson
      ? JSON.stringify({
          notice:
            "Đang chạy chế độ dự phòng nội bộ (chưa cấu hình khóa Gemini API trên máy chủ).",
          summary: req.userPrompt.slice(0, 160),
        })
      : "Hệ thống đang ở chế độ dự phòng nội bộ vì chưa cấu hình khóa Gemini API. Vui lòng thêm GOOGLE_GENERATIVE_AI_API_KEY trong biến môi trường máy chủ để sử dụng đầy đủ trí tuệ nhân tạo Gemini.";

    return {
      provider: this.name,
      model: "heuristic-local-v1",
      text,
      inputTokens: estimateTokens(req.systemInstruction + req.userPrompt),
      outputTokens: estimateTokens(text),
      latencyMs: Date.now() - started,
    };
  }
}

export class AiProviderManager {
  static resolve(
    preferredProvider = "gemini",
    model = DEFAULT_GEMINI_MODEL
  ): ILlmProvider {
    const geminiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
    const resolvedModel = normalizeGeminiModelId(model);
    if (preferredProvider.toLowerCase() === "gemini" && geminiKey) {
      return new GeminiCoreProvider(geminiKey, resolvedModel);
    }
    return new LocalFallbackCoreProvider();
  }
}
