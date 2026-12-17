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
 * Returns topics belonging strictly to the selected class (via Lesson.class_id),
 * optionally narrowed by subject and/or specific lesson.
 * Returns [] if no class is selected.
 */
export function filterTopicsByClass(
  topics: TopicRecord[],
  lessons: LessonRecord[],
  classId: string,
  subjectId?: string,
  lessonId?: string
): TopicRecord[] {
  if (!classId) return [];

  const classLessonIds = new Set(
    filterLessonsByClass(lessons, classId, subjectId).map((l) => l.id)
  );

  if (classLessonIds.size === 0) return [];

  return topics.filter((t) => {
    if (!t.lesson_id || !classLessonIds.has(t.lesson_id)) return false;
    if (subjectId && t.subject_id !== subjectId) return false;
    if (lessonId && t.lesson_id !== lessonId) return false;
    return true;
  });
}

