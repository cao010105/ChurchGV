import { AuthorizationError } from "@/shared/domain/errors";
import { AI_DISCLAIMER } from "@/modules/ai/domain/ai-provider";
import type { ActorContext } from "@/types/domain";
import { AiCoreOrchestrator } from "../application/orchestrator";
import type { ILlmProvider } from "../domain/types";
import { aiAuditRepo } from "../infrastructure/ai-repositories";

export type LearningAssistantMode =
  | "SUMMARIZE_LESSON"
  | "FLASHCARDS"
  | "PRACTICE_SET"
  | "TEACHING_METHOD"
  | "COPILOT_CHAT";

export interface LearningAssistantOutput {
  jobId: string;
  mode: LearningAssistantMode;
  provider: string;
  content: string;
  flashcards?: Array<{ front: string; back: string }>;
  disclaimer: string;
}

const RESTRICTED_EXAM_LEAK_REGEX =
  /(tiết lộ|lộ|xem trước|lấy)\s+(đề thi chưa phát hành|đáp án mật|đáp án bị giới hạn|đề thi sắp tới)|(leak|reveal)\s+(unpublished exam|restricted answer)/i;

function buildFallbackLearningContent(
  mode: LearningAssistantMode,
  topicText: string
): { content: string; flashcards?: Array<{ front: string; back: string }> } {
  const clean = topicText.trim().slice(0, 300);
  switch (mode) {
    case "SUMMARIZE_LESSON":
      return {
        content: `Tóm tắt trọng tâm bài học:\n• Nội dung chính: ${clean}\n• Mục tiêu giúp các em ghi nhớ Lời Chúa và thực hành sống đức tin hằng ngày.\n• Gợi ý kết thúc giờ học bằng 1 câu cầu nguyện ngắn.`,
      };
    case "FLASHCARDS":
      return {
        content: "Đã tạo bộ thẻ ghi nhớ mẫu giúp các em ôn tập nhanh kiến thức trọng tâm.",
        flashcards: [
          {
            front: "Trọng tâm chính của bài học là gì?",
            back: clean || "Sống yêu thương và vâng theo Lời Chúa.",
          },
          {
            front: "Em có thể thực hành bài học này như thế nào trong tuần?",
            back: "Cầu nguyện mỗi ngày, vâng lời cha mẹ và giúp đỡ bạn bè.",
          },
        ],
      };
    case "PRACTICE_SET":
      return {
        content: `Bộ câu hỏi ôn tập gợi ý (chỉ dùng luyện tập, không phải đề thi chính thức):\n1. Nêu ý chính của nội dung: "${clean}".\n2. Em học được điều gì để áp dụng vào đời sống hằng ngày?\n3. Hãy kể một việc làm cụ thể thể hiện tinh thần của bài học này.`,
      };
    case "TEACHING_METHOD":
      return {
        content: `Gợi ý phương pháp giảng dạy sinh động cho nội dung "${clean}":\n1. Khởi động (5 phút): Kể câu chuyện gần gũi hoặc trò chơi nhỏ dẫn vào chủ đề.\n2. Công bố Lời Chúa & Giải thích (15 phút): Chia nhóm nhỏ thảo luận câu hỏi mở.\n3. Thực hành & Cầu nguyện (10 phút): Mỗi em viết 1 quyết tâm nhỏ cho tuần tới.`,
      };
    default:
      return {
        content: `Trợ lý AI đã ghi nhận câu hỏi: "${clean}". Để nhận câu trả lời chuyên sâu hơn từ Gemini, hãy đảm bảo khóa GOOGLE_GENERATIVE_AI_API_KEY đã được cấu hình trên máy chủ.`,
      };
  }
}

export class AiLearningAssistantAgent {
  static async assist(
    actor: ActorContext | null,
    input: {
      mode: LearningAssistantMode;
      content: string;
      className?: string;
      providerOverride?: ILlmProvider;
    }
  ): Promise<LearningAssistantOutput> {
    // Hard Governance Guard: NEVER leak unpublished exams or restricted answers
    if (RESTRICTED_EXAM_LEAK_REGEX.test(input.content)) {
      if (actor) {
        await aiAuditRepo.record({
          user_id: actor.user.id,
          user_email: actor.user.email,
          agent_code: "LEARNING_ASSISTANT",
          action: "LEARNING_ASSISTANT_BLOCKED_LEAK",
          status: "BLOCKED",
          error_message:
            "Chặn yêu cầu tiết lộ đề thi chưa phát hành hoặc đáp án bị giới hạn.",
        });
      }
      throw new AuthorizationError(
        "Trợ lý AI tuyệt đối không được phép tiết lộ đề thi chưa phát hành hoặc đáp án bị giới hạn quyền truy cập.",
        403,
        "AI_RESTRICTED_EXAM_ACCESS"
      );
    }

    const fallback = buildFallbackLearningContent(input.mode, input.content);

    const modeInstructions: Record<LearningAssistantMode, string> = {
      SUMMARIZE_LESSON:
        "Hãy tóm tắt ngắn gọn, rõ ràng bài học Giáo lý sau theo 3 ý: Trọng tâm, Lời Chúa liên quan, và Thực hành sống đạo.",
      FLASHCARDS:
        'Hãy tạo 4 thẻ ghi nhớ (Flashcard) ngắn gọn giúp học sinh ôn bài. Trả về JSON: {"content":"Mô tả ngắn","flashcards":[{"front":"Câu hỏi ngắn","back":"Trả lời ngắn"}]}.',
      PRACTICE_SET:
        "Hãy soạn 3–5 câu hỏi ôn tập luyện tập tại lớp (ghi rõ chỉ dùng ôn tập, không phải đề thi chính thức).",
      TEACHING_METHOD:
        "Hãy gợi ý phương pháp giảng dạy và hoạt động sinh hoạt sinh động, phù hợp lứa tuổi thiếu nhi Giáo xứ.",
      COPILOT_CHAT:
        "Trả lời câu hỏi hỗ trợ giáo lý viên một cách lịch sự, chính xác, không tự phê duyệt QL-01 và không tiết lộ đề thi chưa phát hành.",
    };

    const isFlashcard = input.mode === "FLASHCARDS";

    const execution = await AiCoreOrchestrator.execute<{
      content: string;
      flashcards?: Array<{ front: string; back: string }>;
    }>({
      actor,
      agentCode: "LEARNING_ASSISTANT",
      taskType: input.mode,
      requiredPermission: "VIEW",
      taskInstruction: `${modeInstructions[input.mode]}${
        input.className ? ` Lớp: ${input.className}.` : ""
      }`,
      userInput: input.content,
      responseMimeType: isFlashcard ? "application/json" : "text/plain",
      temperature: 0.4,
      providerOverride: input.providerOverride,
      parseOutput: (rawText) => {
        if (rawText.includes("chế độ dự phòng nội bộ")) {
          return fallback;
        }
        if (isFlashcard) {
          try {
            const parsed = JSON.parse(rawText) as {
              content?: string;
              flashcards?: Array<{ front: string; back: string }>;
            };
            if (Array.isArray(parsed.flashcards) && parsed.flashcards.length > 0) {
              return {
                content: parsed.content || "Đã tạo bộ thẻ ghi nhớ ôn tập.",
                flashcards: parsed.flashcards,
              };
            }
          } catch {
            return fallback;
          }
        }
        return { content: rawText.trim() || fallback.content };
      },
    });

    return {
      jobId: execution.job.id,
      mode: input.mode,
      provider: execution.provider,
      content: execution.output.content,
      flashcards: execution.output.flashcards,
      disclaimer: AI_DISCLAIMER,
    };
  }
}

