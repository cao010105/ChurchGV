import type {
  ILlmProvider,
  LlmGenerateRequest,
  LlmGenerateResponse,
} from "../domain/types";

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

const GEMINI_FALLBACK_MODELS = [
  "gemini-4-hydrogen",
  "gemini-4-neon",
  "gemini-3.8-flash",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-flash-latest",
];

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);
const FALLBACK_STATUSES = new Set([404, 429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Provider-independent Gemini REST Adapter (server-side ONLY).
 * Reads GOOGLE_GENERATIVE_AI_API_KEY exclusively from process.env.
 * Automatically retries on transient 503/429 errors and falls back to other
 * active Gemini models if a model returns 404 or remains overloaded.
 */
export class GeminiCoreProvider implements ILlmProvider {
  readonly name = "GEMINI";

  constructor(
    private readonly apiKey: string,
    private readonly defaultModel = "gemini-4-hydrogen"
  ) {}

  async generate(req: LlmGenerateRequest): Promise<LlmGenerateResponse> {
    const preferred = req.model || this.defaultModel;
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
            await sleep(700);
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
            throw new Error("Gemini API không trả về nội dung.");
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

        if (RETRYABLE_STATUSES.has(res.status) && attempt + 1 < maxAttempts) {
          await sleep(800);
          continue;
        }

        if (FALLBACK_STATUSES.has(res.status)) {
          break; // try next fallback model
        }

        throw new Error(`Gemini API trả về mã lỗi ${res.status}.`);
      }
    }

    if (lastStatus === 503 || lastStatus === 504) {
      throw new Error(
        "Máy chủ Gemini AI đang quá tải tạm thời (503). Hệ thống đã thử các mô hình dự phòng nhưng vẫn bận, vui lòng thử lại sau vài giây."
      );
    }
    if (lastStatus === 429) {
      throw new Error(
        "Khóa Gemini API đang chạm giới hạn tần suất (429). Vui lòng đợi một lát rồi thử lại."
      );
    }

    throw new Error(
      `Gemini API trả về mã lỗi ${lastStatus || 404} (không tìm thấy mô hình khả dụng cho khóa API này).`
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
  static resolve(preferredProvider = "gemini", model = "gemini-4-hydrogen"): ILlmProvider {
    const geminiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
    if (preferredProvider.toLowerCase() === "gemini" && geminiKey) {
      return new GeminiCoreProvider(geminiKey, model);
    }
    return new LocalFallbackCoreProvider();
  }
}

