import type { QuestionType } from "@/types/domain";

export type QuestionCategoryGroup = "MCQ" | "ESSAY" | "PRAYER";

export const QUESTION_GROUP_LABELS: Record<QuestionCategoryGroup, string> = {
  MCQ: "Trắc nghiệm",
  ESSAY: "Tự luận",
  PRAYER: "Câu Kinh",
};

/**
 * Representative QuestionType stored in ExamBlueprintItems for each category group.
 * Keeps full compatibility with the existing Google Sheets ExamBlueprintItems schema.
 */
export const QUESTION_GROUP_REPRESENTATIVE_TYPE: Record<
  QuestionCategoryGroup,
  QuestionType
> = {
  MCQ: "SINGLE_CHOICE",
  ESSAY: "SHORT_ESSAY",
  PRAYER: "PASSAGE_SCRIPTURE",
};

export function getQuestionCategoryGroup(
  type: QuestionType
): QuestionCategoryGroup {
  if (type === "PASSAGE_SCRIPTURE") return "PRAYER";
  if (
    type === "SHORT_ESSAY" ||
    type === "LONG_ESSAY" ||
    type === "FILL_IN_BLANK"
  ) {
    return "ESSAY";
  }
  return "MCQ";
}

export function getQuestionGroupLabelFromType(
  type: QuestionType | "ANY"
): string {
  if (type === "ANY") return "Tất cả loại câu";
  return QUESTION_GROUP_LABELS[getQuestionCategoryGroup(type)];
}

/**
 * Matches a question's actual type against a blueprint item's question_type.
 * When `groupMode` is true (new simplified matrices where topic_id === ""),
 * representative types (SINGLE_CHOICE, SHORT_ESSAY, PASSAGE_SCRIPTURE) match their whole group.
 */
export function matchesBlueprintItemType(
  questionType: QuestionType,
  itemType: QuestionType | "ANY",
  groupMode = false
): boolean {
  if (itemType === "ANY") return true;
  if (groupMode) {
    if (itemType === "SINGLE_CHOICE") {
      return getQuestionCategoryGroup(questionType) === "MCQ";
    }
    if (itemType === "SHORT_ESSAY") {
      return getQuestionCategoryGroup(questionType) === "ESSAY";
    }
    if (itemType === "PASSAGE_SCRIPTURE") {
      return getQuestionCategoryGroup(questionType) === "PRAYER";
    }
  }
  return questionType === itemType;
}

