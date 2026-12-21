import React from "react";
import type { ExamHeaderConfig } from "@/modules/exams/domain/exam-header";
import type { FrozenQuestionSnapshot } from "@/types/domain";

export interface PrintableExamQuestion {
  id?: string;
  source_question_id: string;
  order_index: number;
  points: number;
  snapshot: FrozenQuestionSnapshot;
}

const CHOICE_TYPES = new Set([
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "TRUE_FALSE",
  "MATCHING",
]);

function isEssayOrPrayerQuestion(q: PrintableExamQuestion): boolean {
  if (!CHOICE_TYPES.has(q.snapshot.question_type)) return true;
  return q.snapshot.options.length === 0;
}

function getSectionRank(q: PrintableExamQuestion): number {
  if (!isEssayOrPrayerQuestion(q)) return 0; // PHẦN TRẮC NGHIỆM
  if (q.snapshot.question_type === "PASSAGE_SCRIPTURE") return 2; // PHẦN CÂU KINH
  return 1; // PHẦN TỰ LUẬN
}

export function sortQuestionsBySection<T extends PrintableExamQuestion>(
  questions: readonly T[]
): T[] {
  return [...questions].sort((a, b) => {
    const rankDiff = getSectionRank(a) - getSectionRank(b);
    if (rankDiff !== 0) return rankDiff;
    return a.order_index - b.order_index;
  });
}

function getDottedLineCount(q: PrintableExamQuestion): number {
  const stemLower = (q.snapshot.stem_html ?? "").toLowerCase();
  if (
    q.snapshot.question_type === "LONG_ESSAY" ||
    q.snapshot.question_type === "PASSAGE_SCRIPTURE" ||
    stemLower.includes("đọc kinh") ||
    stemLower.includes("viết kinh") ||
    stemLower.includes("kinh ")
  ) {
    return 4;
  }
  return 3;
}

/**
 * Estimates height (in mm) of a question block on an A4 page (13pt stem, 12pt options, 2 columns)
 * so the A4 preview splits pages strictly between whole questions (never splitting A,B and C,D).
 */
function estimateQuestionHeightMm(
  q: PrintableExamQuestion,
  stemSize = 13,
  optSize = 12
): number {
  const stemScale = stemSize / 13;
  const optScale = optSize / 12;
  const charsPerStemLine = Math.max(54, Math.round(82 * (13 / stemSize)));
  const charsPerOptCol = Math.max(28, Math.round(40 * (12 / optSize)));

  const stemChars = (q.snapshot.stem_html ?? "").length;
  const stemLines = Math.max(1, Math.ceil((stemChars + 10) / charsPerStemLine));
  let mm = stemLines * (5.4 * stemScale) + (stemSize <= 11 ? 1.8 : 2.6);

  if (q.snapshot.passage_text) {
    const pLines = Math.max(1, Math.ceil(q.snapshot.passage_text.length / charsPerStemLine));
    mm += pLines * (4.6 * optScale) + 2.0;
  }

  if (isEssayOrPrayerQuestion(q)) {
    const lines = getDottedLineCount(q);
    const lineMm = stemSize <= 11 ? 4.8 : stemSize === 12 ? 5.4 : 6.0;
    mm += lines * lineMm + 1.8;
  } else {
    const optRows = Math.ceil(q.snapshot.options.length / 2);
    const maxOptLen = Math.max(
      0,
      ...q.snapshot.options.map((o) => (o.content_html ?? "").length)
    );
    const rowHeight =
      maxOptLen > charsPerOptCol ? 8.6 * optScale : 4.8 * optScale;
    mm += optRows * rowHeight + (optSize <= 11 ? 1.2 : 1.6);
  }

  return mm;
}

export interface A4PageChunk {
  pageNumber: number;
  isFirstPage: boolean;
  isLastPage: boolean;
  questions: Array<{
    item: PrintableExamQuestion;
    displayIndex: number;
    showSectionHeader?: string;
    extraDottedLines?: number;
  }>;
}

/**
 * Splits questions into clean A4 pages (usable height ~275mm with 11mm top/bottom margins).
 * Scales dynamically with font sizes so shrinking text pulls questions from Page 2 up to Page 1,
 * prioritizing fitting into 1 double-sided sheet (2 pages) whenever possible.
 */
export function paginateExamForA4(
  questions: PrintableExamQuestion[],
  hasInstructions: boolean,
  stemSize = 13,
  optSize = 12
): A4PageChunk[] {
  const PAGE_USABLE_MM = 275;
  const HEADER_MM = hasInstructions ? 60 : 54;
  const FOOTER_MM = 11;
  const SECTION_HEADER_MM = stemSize <= 11 ? 7.0 : 8.0;

  const pages: A4PageChunk[] = [];
  let current: A4PageChunk["questions"] = [];
  let usedMm = HEADER_MM;
  let lastWasEssay: boolean | null = null;

  questions.forEach((item, idx) => {
    const isEssay = isEssayOrPrayerQuestion(item);
    let sectionHeader: string | undefined;
    if (lastWasEssay === null) {
      sectionHeader = isEssay ? "PHẦN TỰ LUẬN" : "PHẦN TRẮC NGHIỆM";
    } else if (lastWasEssay !== isEssay) {
      sectionHeader = isEssay ? "PHẦN TỰ LUẬN" : "PHẦN TRẮC NGHIỆM";
    }
    lastWasEssay = isEssay;

    const blockMm =
      estimateQuestionHeightMm(item, stemSize, optSize) +
      (sectionHeader ? SECTION_HEADER_MM : 0);

    // If adding this whole question exceeds the current A4 page, move the ENTIRE question to the next page!
    if (current.length > 0 && usedMm + blockMm > PAGE_USABLE_MM) {
      pages.push({
        pageNumber: pages.length + 1,
        isFirstPage: pages.length === 0,
        isLastPage: false,
        questions: current,
      });
      current = [];
      usedMm = 0;
    }

    current.push({
      item,
      displayIndex: idx + 1,
      showSectionHeader: sectionHeader,
    });
    usedMm += blockMm;
  });

  // Push final page (if footer barely overflows, keep on last page if within 8mm tolerance)
  let lastPageUsedMm = usedMm;
  if (current.length > 0 || pages.length === 0) {
    if (current.length > 0 && usedMm + FOOTER_MM > PAGE_USABLE_MM + 8) {
      pages.push({
        pageNumber: pages.length + 1,
        isFirstPage: pages.length === 0,
        isLastPage: false,
        questions: current,
      });
      pages.push({
        pageNumber: pages.length + 1,
        isFirstPage: false,
        isLastPage: true,
        questions: [],
      });
      lastPageUsedMm = 0;
    } else {
      pages.push({
        pageNumber: pages.length + 1,
        isFirstPage: pages.length === 0,
        isLastPage: true,
        questions: current,
      });
    }
  } else {
    pages[pages.length - 1].isLastPage = true;
  }

  // Distribute remaining vertical space on the last page as extra "....." writing lines
  // for essay / prayer questions so the back side of Sheet 1 fills cleanly down to the bottom.
  const finalPage = pages[pages.length - 1];
  const essaySlots = finalPage.questions.filter((q) =>
    isEssayOrPrayerQuestion(q.item)
  );
  const remainingMm = PAGE_USABLE_MM - lastPageUsedMm - FOOTER_MM - 6;
  if (essaySlots.length > 0 && remainingMm > 10) {
    const lineMm = stemSize <= 11 ? 5.0 : stemSize === 12 ? 5.6 : 6.2;
    const extraTotal = Math.min(
      essaySlots.length * 5,
      Math.floor(remainingMm / lineMm)
    );
    for (let i = 0; i < extraTotal; i++) {
      const target = essaySlots[i % essaySlots.length];
      target.extraDottedLines = (target.extraDottedLines ?? 0) + 1;
    }
  }

  return pages;
}

interface ExamA4DocumentProps {
  header: ExamHeaderConfig;
  questions: PrintableExamQuestion[];
  totalPoints: number;
  variantCount: number;
  /** "preview" renders distinct visual A4 sheets; "print" renders continuous print-ready flow with break-inside-avoid */
  mode: "preview" | "print";
}

function QuestionBlock({
  item,
  displayIndex,
  showSectionHeader,
  sectionPoints,
  header,
  extraDottedLines = 0,
}: {
  item: PrintableExamQuestion;
  displayIndex: number;
  showSectionHeader?: string;
  sectionPoints?: number;
  header: ExamHeaderConfig;
  extraDottedLines?: number;
}) {
  const isEssay = isEssayOrPrayerQuestion(item);
  const dottedLines = isEssay ? getDottedLineCount(item) + extraDottedLines : 0;
  const stemSize = header.stem_font_size ?? 13;
  const optSize = header.option_font_size ?? 12;
  const stemBold = header.stem_bold ?? true;
  const stemItalic = header.stem_italic ?? false;
  const stemUnderline = header.stem_underline ?? false;
  const optBold = header.option_bold ?? false;
  const optItalic = header.option_italic ?? false;
  const optUnderline = header.option_underline ?? false;

  return (
    <>
      {showSectionHeader && (
        <div
          className="exam-section-header mb-1.5 mt-2.5 font-bold uppercase"
          style={{ fontSize: `${stemSize}pt`, breakAfter: "avoid", pageBreakAfter: "avoid" }}
        >
          {showSectionHeader}
          {sectionPoints !== undefined && sectionPoints > 0 && (
            <span className="font-normal normal-case">
              {" "}
              ({sectionPoints} điểm)
            </span>
          )}
        </div>
      )}
      <div
        className={`exam-question-block text-justify ${stemSize <= 11 ? "mb-1.5" : "mb-2"}`}
        style={{
          breakInside: "avoid",
          pageBreakInside: "avoid",
        }}
      >
        {item.snapshot.passage_text && (
          <blockquote
            className="mb-1 border-l-2 border-slate-400 pl-2.5 italic"
            style={{ fontSize: `${optSize}pt`, lineHeight: 1.3 }}
          >
            &ldquo;{item.snapshot.passage_text}&rdquo;{" "}
            {item.snapshot.scripture_citation &&
              `(${item.snapshot.scripture_citation})`}
          </blockquote>
        )}

        {/* Question Stem */}
        <div
          style={{
            fontSize: `${stemSize}pt`,
            lineHeight: 1.32,
            fontWeight: stemBold ? 700 : 400,
            fontStyle: stemItalic ? "italic" : "normal",
            textDecoration: stemUnderline ? "underline" : "none",
          }}
        >
          Câu {displayIndex}: {item.snapshot.stem_html}
        </div>

        {/* Multiple-Choice Options A/B/C/D */}
        {!isEssay && item.snapshot.options.length > 0 && (
          <div
            className="mt-0.5 grid grid-cols-2 gap-x-5 gap-y-0.5 pl-5"
            style={{
              fontSize: `${optSize}pt`,
              lineHeight: 1.28,
              fontWeight: optBold ? 700 : 400,
              fontStyle: optItalic ? "italic" : "normal",
              textDecoration: optUnderline ? "underline" : "none",
            }}
          >
            {item.snapshot.options.map((o) => (
              <div key={o.option_key} className="break-words">
                <span className="font-semibold">{o.option_key}.</span>{" "}
                {o.content_html}
                {o.match_target_text && ` ↔ ${o.match_target_text}`}
              </div>
            ))}
          </div>
        )}

        {/* Essay / Prayer dotted writing lines for children */}
        {isEssay && (
          <div className={`mt-1 pl-2 ${stemSize <= 11 ? "space-y-1.5" : "space-y-2.5"}`}>
            {Array.from({ length: dottedLines }).map((_, lineIdx) => (
              <div
                key={lineIdx}
                className="w-full border-b border-dotted border-slate-700"
                style={{
                  height: stemSize <= 11 ? "13px" : stemSize === 12 ? "15px" : "16px",
                }}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function ExamHeaderBlock({
  header,
  variantCount,
}: {
  header: ExamHeaderConfig;
  variantCount: number;
}) {
  return (
    <>
      <header
        className="grid grid-cols-12 items-start gap-3 leading-snug"
        style={{ fontSize: "13pt" }}
      >
        <div className="col-span-6 space-y-1 font-bold">
          <div>{header.diocese_name}</div>
          <div>{header.church_name}</div>
          <div>{header.exam_date_label}</div>
        </div>

        {header.show_student_box && (
          <div className="col-span-6 flex flex-col items-center text-center">
            <div className="font-bold">Tên Thánh, Họ và Tên</div>
            <div className="mt-1 w-full overflow-hidden tracking-widest text-[12pt]">
              ..................................................
            </div>
            <div className="mt-1 font-bold">
              {header.class_name.toLowerCase().startsWith("lớp")
                ? header.class_name
                : `Lớp ${header.class_name}`}
            </div>
            <div className="mt-1 flex h-[74px] w-[148px] items-start justify-center rounded-[50%] border-[1.5px] border-[#4a749f] pt-1.5">
              <span className="text-[13pt] font-bold tracking-wide">ĐIỂM</span>
            </div>
          </div>
        )}
      </header>

      <div className="mt-2 text-center">
        <h1
          className="font-bold uppercase tracking-wide"
          style={{ fontSize: "14pt" }}
        >
          {header.exam_title}
        </h1>
        {variantCount > 1 && (
          <p className="mt-0.5 italic text-slate-700" style={{ fontSize: "11pt" }}>
            Mã đề: {header.exam_code} • Thời gian: {header.duration_minutes} phút
          </p>
        )}
      </div>

      {header.instructions && (
        <p className="mt-1.5 italic text-slate-700" style={{ fontSize: "11.5pt" }}>
          {header.instructions}
        </p>
      )}
    </>
  );
}

export function ExamA4Document({
  header,
  questions,
  totalPoints,
  variantCount,
  mode,
}: ExamA4DocumentProps) {
  const orderedQuestions = sortQuestionsBySection(questions);

  const mcqPoints = Number(
    orderedQuestions
      .filter((q) => !isEssayOrPrayerQuestion(q))
      .reduce((s, q) => s + q.points, 0)
      .toFixed(2)
  );
  const essayPoints = Number(
    orderedQuestions
      .filter((q) => isEssayOrPrayerQuestion(q))
      .reduce((s, q) => s + q.points, 0)
      .toFixed(2)
  );

  const reqStem = header.stem_font_size ?? 13;
  const reqOpt = header.option_font_size ?? 12;
  let effectiveStem = reqStem;
  let effectiveOpt = reqOpt;
  let pages = paginateExamForA4(
    orderedQuestions,
    Boolean(header.instructions),
    effectiveStem,
    effectiveOpt
  );

  // Prioritize fitting into 1 double-sided sheet (2 pages) for all variants (001, 002, 003, 004...)
  if (pages.length === 3) {
    for (const step of [1, 2]) {
      const tryStem = Math.max(11, reqStem - step);
      const tryOpt = Math.max(10, reqOpt - step);
      const tryPages = paginateExamForA4(
        orderedQuestions,
        Boolean(header.instructions),
        tryStem,
        tryOpt
      );
      if (tryPages.length <= 2) {
        effectiveStem = tryStem;
        effectiveOpt = tryOpt;
        pages = tryPages;
        break;
      }
    }
  }

  const effectiveHeader: ExamHeaderConfig =
    effectiveStem !== reqStem || effectiveOpt !== reqOpt
      ? {
          ...header,
          stem_font_size: effectiveStem,
          option_font_size: effectiveOpt,
        }
      : header;

  const autoFittedToOneSheet =
    effectiveStem !== reqStem || effectiveOpt !== reqOpt;
  const totalSheets = Math.ceil(pages.length / 2);

  if (mode === "print") {
    return (
      <div className="a4-print-root">
        {pages.map((page, pIdx) => (
          <article
            key={page.pageNumber}
            className="a4-print-sheet mx-auto flex min-h-[296mm] w-full flex-col justify-between bg-white px-[14mm] py-[11mm] text-slate-950 shadow-md print:min-h-[275mm] print:shadow-none"
            style={{
              fontFamily: '"Times New Roman", Times, serif',
              breakAfter: pIdx < pages.length - 1 ? "page" : "auto",
              pageBreakAfter: pIdx < pages.length - 1 ? "always" : "auto",
            }}
          >
            <div>
              {page.isFirstPage && (
                <ExamHeaderBlock header={effectiveHeader} variantCount={variantCount} />
              )}

              <section className={page.isFirstPage ? "mt-2" : ""}>
                {page.questions.map((q) => (
                  <QuestionBlock
                    key={`${q.item.source_question_id}_${q.displayIndex}`}
                    item={q.item}
                    displayIndex={q.displayIndex}
                    showSectionHeader={q.showSectionHeader}
                    header={effectiveHeader}
                    extraDottedLines={q.extraDottedLines}
                    sectionPoints={
                      q.showSectionHeader === "PHẦN TỰ LUẬN"
                        ? essayPoints
                        : q.showSectionHeader === "PHẦN TRẮC NGHIỆM"
                          ? mcqPoints || totalPoints
                          : undefined
                    }
                  />
                ))}
              </section>
            </div>

            {page.isLastPage && (
              <footer
                className="exam-question-block mt-auto pt-4 text-center font-bold tracking-wide text-slate-900"
                style={{
                  fontSize: "13pt",
                  breakInside: "avoid",
                  pageBreakInside: "avoid",
                }}
              >
                XIN CHÚA CHÚC LÀNH CHO EM !!!
              </footer>
            )}
          </article>
        ))}
      </div>
    );
  }

  // Preview mode: render each A4 page cleanly so users see exact 2-sided sheet count & zero split questions
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
        <span className="font-medium">
          Khổ A4 (210 × 297 mm) • Times New Roman (Câu hỏi {effectiveStem}pt, A/B/C/D {effectiveOpt}pt) •{" "}
          <strong className="text-blue-700">
            {pages.length} trang ({totalSheets} tờ in 2 mặt)
          </strong>
          {autoFittedToOneSheet && (
            <span className="ml-1.5 text-emerald-700">
              (Đã tự động cân chỉnh vừa 1 tờ 2 mặt)
            </span>
          )}
        </span>
        <span className="text-slate-500">
          Tự động đẩy trọn câu sang trang mới - không cắt đôi đáp án
        </span>
      </div>

      {pages.map((page) => {
        const sheetNum = Math.ceil(page.pageNumber / 2);
        const sideLabel = page.pageNumber % 2 === 1 ? "Mặt trước" : "Mặt sau";
        return (
          <div key={page.pageNumber} className="space-y-1">
            <div className="flex items-center justify-between px-1 font-sans text-[11px] font-semibold text-slate-600">
              <span>
                Trang {page.pageNumber}/{pages.length} - Tờ {sheetNum} ({sideLabel})
              </span>
              <span>210 × 297 mm</span>
            </div>
            <div
              className="mx-auto flex min-h-[297mm] w-full max-w-[210mm] flex-col justify-between bg-white px-[14mm] py-[11mm] text-slate-950 shadow-md"
              style={{ fontFamily: '"Times New Roman", Times, serif' }}
            >
              <div>
                {page.isFirstPage && (
                  <ExamHeaderBlock header={effectiveHeader} variantCount={variantCount} />
                )}

                <div className={page.isFirstPage ? "mt-2" : ""}>
                  {page.questions.map((q) => (
                    <QuestionBlock
                      key={`${q.item.source_question_id}_${q.displayIndex}`}
                      item={q.item}
                      displayIndex={q.displayIndex}
                      showSectionHeader={q.showSectionHeader}
                      header={effectiveHeader}
                      extraDottedLines={q.extraDottedLines}
                      sectionPoints={
                        q.showSectionHeader === "PHẦN TỰ LUẬN"
                          ? essayPoints
                          : q.showSectionHeader === "PHẦN TRẮC NGHIỆM"
                            ? mcqPoints || totalPoints
                            : undefined
                      }
                    />
                  ))}
                </div>
              </div>

              {page.isLastPage && (
                <div
                  className="mt-auto pt-4 text-center font-bold tracking-wide text-slate-900"
                  style={{ fontSize: "13pt" }}
                >
                  XIN CHÚA CHÚC LÀNH CHO EM !!!
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

