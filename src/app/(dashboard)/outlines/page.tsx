import { getCurrentActor } from "@/lib/auth/session";
import { listClassesForActor } from "@/lib/services/class-service";
import { getCurriculumData } from "@/lib/services/curriculum-service";
import { listSubjectsForActor } from "@/lib/services/subject-service";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GuidePanel } from "@/components/shared/guide-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";

export default async function OutlinesPage() {
  const actor = await getCurrentActor();
  const [curriculum, classes, subjects] = await Promise.all([
    getCurriculumData(actor),
    listClassesForActor(actor),
    listSubjectsForActor(actor),
  ]);

  const classMap = new Map(classes.map((c) => [c.id, c.name]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Đề cương Ôn tập</h1>
        <p className="mt-1 text-sm text-slate-600">
          Tổng hợp nội dung trọng tâm, câu Kinh Thánh, nhân vật, sự kiện và kiến
          thức cần ghi nhớ theo từng môn học &amp; chủ đề.
        </p>
      </div>

      <GuidePanel {...PAGE_GUIDES.outlines} />

      {subjects.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-slate-500">
            Chưa có môn học nào. Hãy tạo Môn học và Bài học/Chủ đề trong mục
            Chương trình học.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {subjects.map((sub) => {
            const subLessons = curriculum.lessons.filter(
              (l) => l.subject_id === sub.id
            );
            const subTopics = curriculum.topics.filter(
              (t) => t.subject_id === sub.id
            );
            return (
              <Card key={sub.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>{sub.name}</CardTitle>
                      <CardDescription>
                        {subLessons.length} bài học • {subTopics.length} chủ đề
                      </CardDescription>
                    </div>
                    <Badge variant="navy">{sub.content_group}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  {subLessons.length === 0 && subTopics.length === 0 ? (
                    <p className="text-slate-500">
                      Chưa có nội dung đề cương cho môn học này.
                    </p>
                  ) : (
                    <>
                      {subLessons.map((l) => (
                        <div
                          key={l.id}
                          className="rounded-lg border border-slate-200 bg-slate-50/50 p-4"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="navy">Bài {l.lesson_number}</Badge>
                            <span className="font-semibold text-slate-900">
                              {l.title}
                            </span>
                            <span className="text-xs text-slate-500">
                              ({classMap.get(l.class_id) ?? l.class_id})
                            </span>
                          </div>
                          {l.key_points && (
                            <p className="mt-2 text-slate-700">
                              <strong>Kiến thức trọng tâm:</strong>{" "}
                              {l.key_points}
                            </p>
                          )}
                          <div className="mt-2 grid gap-1 text-xs text-slate-600 sm:grid-cols-2">
                            {l.scripture_refs && (
                              <div>
                                <strong>Câu Kinh Thánh:</strong>{" "}
                                {l.scripture_refs}
                              </div>
                            )}
                            {l.characters && (
                              <div>
                                <strong>Nhân vật:</strong> {l.characters}
                              </div>
                            )}
                            {l.events && (
                              <div>
                                <strong>Sự kiện:</strong> {l.events}
                              </div>
                            )}
                            {l.objectives && (
                              <div>
                                <strong>Mục tiêu:</strong> {l.objectives}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}

                      {subTopics.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-xs font-semibold uppercase text-slate-500">
                            Chủ đề &amp; Nội dung ghi nhớ
                          </div>
                          {subTopics.map((t) => (
                            <div
                              key={t.id}
                              className="rounded-lg border border-slate-200 p-3 text-xs"
                            >
                              <div className="font-semibold text-slate-900">
                                {t.name} ({t.code})
                              </div>
                              {t.outline_notes && (
                                <p className="mt-1 text-slate-600">
                                  <strong>Nội dung cần học:</strong>{" "}
                                  {t.outline_notes}
                                </p>
                              )}
                              {t.memorize_points && (
                                <p className="mt-1 text-emerald-800">
                                  <strong>Cần ghi nhớ:</strong>{" "}
                                  {t.memorize_points}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

