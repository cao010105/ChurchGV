import type { LessonRecord, TopicRecord } from "@/types/domain";

/**
 * Returns lessons belonging strictly to the selected class (and optional subject).
 * Returns [] if no class is selected so child dropdowns stay locked until Ngành -> Lớp is chosen.
 */
export function filterLessonsByClass(
  lessons: LessonRecord[],
  classId: string,
  subjectId?: string
): LessonRecord[] {
  if (!classId) return [];
  return lessons.filter(
    (l) =>
      l.class_id === classId &&
      (!subjectId || l.subject_id === subjectId)
  );
}

/**
 * Returns ACTIVE topics strictly belonging to the selected fixed Subject (Giáo lý or Kinh Thánh).
 * Returns [] if no subject is selected.
 */
export function filterTopicsBySubject(
  topics: TopicRecord[],
  subjectId: string
): TopicRecord[] {
  if (!subjectId) return [];
  return topics.filter(
    (t) => t.status === "ACTIVE" && t.subject_id === subjectId
  );
}

/**
 * Returns topics belonging to the selected subject and (if linked to a lesson) matching the selected class.
 * Global subject topics (lesson_id === "") are included for all classes of that subject.
 */
export function filterTopicsByClass(
  topics: TopicRecord[],
  lessons: LessonRecord[],
  classId: string,
  subjectId?: string,
  lessonId?: string
): TopicRecord[] {
  if (!classId && !subjectId) return [];

  const classLessonIds = classId
    ? new Set(filterLessonsByClass(lessons, classId, subjectId).map((l) => l.id))
    : new Set<string>();

  return topics.filter((t) => {
    if (t.status !== "ACTIVE") return false;
    if (subjectId && t.subject_id !== subjectId) return false;
    if (lessonId) {
      return t.lesson_id === lessonId;
    }
    // If topic is linked to a specific lesson, ensure that lesson belongs to the selected class
    if (classId && t.lesson_id) {
      return classLessonIds.has(t.lesson_id);
    }
    return true;
  });
}
