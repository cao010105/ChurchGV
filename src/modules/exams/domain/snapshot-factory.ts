import { safeJsonParse } from "@/lib/utils";
import type {
  FrozenQuestionOption,
  FrozenQuestionSnapshot,
  QuestionOptionRecord,
  QuestionRecord,
  QuestionVersionRecord,
} from "@/types/domain";

/**
 * Pure Domain Factory for freezing an approved QuestionVersion into an
 * immutable ExamQuestion snapshot (Hard Invariant INV-05).
 */
export class ExamSnapshotFactory {
  static shuffle<T>(items: readonly T[]): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  static createFrozenSnapshot(
    question: QuestionRecord,
    approvedVersion: QuestionVersionRecord,
    versionOptions: readonly QuestionOptionRecord[],
    shouldShuffleOptions: boolean
  ): FrozenQuestionSnapshot {
    const canShuffleOpts =
      shouldShuffleOptions &&
      (question.question_type === "SINGLE_CHOICE" ||
        question.question_type === "MULTIPLE_CHOICE") &&
      versionOptions.length > 1;

    const ordered = canShuffleOpts
      ? ExamSnapshotFactory.shuffle(versionOptions)
      : [...versionOptions].sort((a, b) => a.sort_order - b.sort_order);

    const mappedOptions: FrozenQuestionOption[] = ordered.map((opt, idx) => ({
      option_key:
        question.question_type === "MATCHING"
          ? String(idx + 1)
          : String.fromCharCode(65 + idx),
      content_html: opt.content_html,
      match_target_text: opt.match_target_text,
      is_correct: opt.is_correct,
    }));

    const correctKeys = mappedOptions
      .filter((o) => o.is_correct)
      .map((o) => o.option_key);

    const answerObj = safeJsonParse<{ text?: string }>(
      approvedVersion.answer_key_json,
      {}
    );
    const rubricObj = safeJsonParse<{ text?: string }>(
      approvedVersion.rubric_json,
      {}
    );
    const attachments = safeJsonParse<string[]>(
      approvedVersion.attachment_ids_json,
      []
    );

    return {
      source_code: question.code,
      source_version_number: approvedVersion.version_number,
      question_type: question.question_type,
      difficulty_level: question.difficulty_level,
      topic_id: question.topic_id,
      stem_html: approvedVersion.stem_html,
      passage_text: approvedVersion.passage_text,
      scripture_citation: approvedVersion.scripture_citation,
      options: mappedOptions,
      correct_keys: correctKeys,
      answer_key_text: answerObj.text ?? "",
      explanation_html: approvedVersion.explanation_html,
      rubric_text: rubricObj.text ?? "",
      attachment_ids: attachments,
    };
  }
}

