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
  "gemini-flash-latest",
];

/**
 * Provider-independent Gemini REST Adapter (server-side ONLY).
 * Reads GOOGLE_GENERATIVE_AI_API_KEY exclusively from process.env.
 * Automatically falls back to active Gemini models if a deprecated model returns 404.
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
    const timeoutMs = req.timeoutMs ?? 25_000;
    const started = Date.now();
    let lastStatus = 0;

    for (const model of candidates) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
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
            ...(req.responseMimeType
              ? { responseMimeType: req.responseMimeType }
              : {}),
          },
        }),
      });

      if (res.status === 404) {
        lastStatus = 404;
        continue;
      }

      if (!res.ok) {
        throw new Error(`Gemini API trả về mã lỗi ${res.status}.`);
      }

      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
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

