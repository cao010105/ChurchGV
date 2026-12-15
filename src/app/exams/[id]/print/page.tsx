import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { assertPermission } from "@/lib/rbac/authorization";
import { getExamDetailForActor } from "@/lib/services/exam-generator-service";
import { resolveExamHeaderConfig } from "@/modules/exams/domain/exam-header";
import { PrintTriggerBar } from "@/components/exams/print-trigger-bar";

/**
 * Dedicated A4 Print Layout (outside DashboardLayout -> ZERO sidebar/topbar chrome).
 */
export default async function ExamPrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ versionId?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  assertPermission(actor, "exams", "EXPORT");

  const { id } = await params;
  const query = await searchParams;
  const exam = await getExamDetailForActor(actor, id);
  const version =
    exam.versions.find((v) => v.id === query.versionId) ?? exam.versions[0];

  const header = resolveExamHeaderConfig(exam, version);

  return (
    <div className="min-h-screen bg-slate-100 py-6 print:bg-white print:p-0">
      <style>{`
        @page {
          size: A4 portrait;
          margin: 15mm 16mm 15mm 18mm;
        }
        @media print {
          html, body {
            width: 210mm;
            background: white !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .a4-print-sheet {
            width: 100% !important;
            max-width: none !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
          }
          .exam-question-block {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>

      <div className="mx-auto max-w-[210mm] px-4 print:max-w-none print:px-0">
        <PrintTriggerBar examTitle={exam.title} />

        <article
          className="a4-print-sheet mx-auto min-h-[297mm] w-full bg-white px-[18mm] py-[15mm] text-slate-950 shadow-md print:shadow-none"
          style={{ fontFamily: '"Times New Roman", Georgia, serif' }}
        >
          {/* 2-Column Church Exam Header */}
          <header className="grid grid-cols-12 items-start gap-4 text-[15px] leading-snug">
            <div className="col-span-6 space-y-2 font-bold">
              <div>{header.diocese_name}</div>
              <div>{header.church_name}</div>
              <div>{header.exam_date_label}</div>
            </div>

            {header.show_student_box && (
              <div className="col-span-6 flex flex-col items-center text-center">
                <div className="font-bold">Tên Thánh, Họ và Tên</div>
                <div className="mt-2 w-full overflow-hidden tracking-widest">
                  ....................................................
                </div>
                <div className="mt-2 font-bold">
                  {header.class_name.toLowerCase().startsWith("lớp")
                    ? header.class_name
                    : `Lớp ${header.class_name}`}
                </div>
                <div className="mt-2 flex h-24 w-44 items-start justify-center rounded-[50%] border-[1.5px] border-[#4a749f] pt-2.5">
                  <span className="text-base font-bold tracking-wide">
                    ĐIỂM
                  </span>
                </div>
              </div>
            )}
          </header>

          <div className="mt-3 text-center">
            <h1 className="text-lg font-bold uppercase tracking-wide">
              {header.exam_title}
            </h1>
            {exam.versions.length > 1 && (
              <p className="mt-0.5 text-xs italic">
                Mã đề: {header.exam_code} • Thời gian: {header.duration_minutes}{" "}
                phút
              </p>
            )}
          </div>

          {header.instructions && (
            <p className="mt-3 text-xs italic">{header.instructions}</p>
          )}

          <div className="mt-4 text-[15px]">
            <strong className="uppercase">PHẦN TRẮC NGHIỆM :</strong>{" "}
            <span>({exam.total_points} điểm)</span>
          </div>

          <section className="mt-3 space-y-3.5 text-[15px] leading-[1.45]">
            {version.questions.map((q) => (
              <div
                key={q.id}
                className="exam-question-block break-inside-avoid text-justify"
              >
                {q.snapshot.passage_text && (
                  <blockquote className="mb-1.5 border-l-2 border-slate-400 pl-3 text-sm italic">
                    &ldquo;{q.snapshot.passage_text}&rdquo;{" "}
                    {q.snapshot.scripture_citation &&
                      `(${q.snapshot.scripture_citation})`}
                  </blockquote>
                )}
                <div className="font-bold">
                  Câu {q.order_index}: {q.snapshot.stem_html}
                </div>
                {q.snapshot.options.length > 0 && (
                  <div className="mt-1 grid grid-cols-2 gap-x-6 gap-y-1 pl-6 text-[14px]">
                    {q.snapshot.options.map((o) => (
                      <div key={o.option_key}>
                        {o.option_key}. &nbsp;{o.content_html}
                        {o.match_target_text && ` ↔ ${o.match_target_text}`}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </section>

          <footer className="exam-question-block mt-8 break-inside-avoid pt-3 text-center text-sm font-bold tracking-wide text-slate-900">
            XIN CHÚA CHÚC LÀNH CHO EM !!!
          </footer>
        </article>
      </div>
    </div>
  );
}

