import ExcelJS from "exceljs";
import {
  FIXED_SYSTEM_SUBJECTS,
  resolveFixedSubject,
} from "@/lib/constants/subjects";
import { curriculumRepo } from "@/lib/db/curriculum-repositories";
import { classesRepo, subjectsRepo } from "@/lib/db/repositories";
import { buildLessonCode } from "@/modules/questions/application/question-lesson-service";

export const EXCEL_TEMPLATE_FILENAME = "MAU_NHAP_CAU_HOI_HANG_LOAT.xlsx";

export const MAIN_SHEET_NAME = "DANH_SACH_CAU_HOI";

export const TEMPLATE_SHEET_NAMES = [
  "HUONG_DAN",
  "DANH_SACH_CAU_HOI",
  "DANH_MUC_NGANH",
  "DANH_MUC_LOP",
  "DANH_MUC_MON_HOC",
  "DANH_MUC_CHU_DE",
  "DANH_MUC_BAI_HOC",
  "DANH_MUC_LOAI_CAU_HOI",
] as const;

export const MAIN_SHEET_COLUMNS = [
  { header: "STT", key: "stt", width: 8, isCode: false },
  { header: "MaNganh", key: "ma_nganh", width: 16, isCode: true },
  { header: "TenNganh", key: "ten_nganh", width: 20, isCode: false },
  { header: "MaLop", key: "ma_lop", width: 18, isCode: true },
  { header: "TenLop", key: "ten_lop", width: 22, isCode: false },
  { header: "MaMonHoc", key: "ma_mon_hoc", width: 16, isCode: true },
  { header: "TenMonHoc", key: "ten_mon_hoc", width: 18, isCode: false },
  { header: "MaChuDe", key: "ma_chu_de", width: 20, isCode: true },
  { header: "TenChuDe", key: "ten_chu_de", width: 26, isCode: false },
  { header: "MaBaiHoc", key: "ma_bai_hoc", width: 26, isCode: true },
  { header: "LoaiCauHoi", key: "loai_cau_hoi", width: 20, isCode: true },
  { header: "MucDo", key: "muc_do", width: 16, isCode: true },
  { header: "NoiDungCauHoi", key: "noi_dung_cau_hoi", width: 46, isCode: false },
  { header: "DapAnA", key: "dap_an_a", width: 24, isCode: false },
  { header: "DapAnB", key: "dap_an_b", width: 24, isCode: false },
  { header: "DapAnC", key: "dap_an_c", width: 24, isCode: false },
  { header: "DapAnD", key: "dap_an_d", width: 24, isCode: false },
  { header: "DapAnE", key: "dap_an_e", width: 22, isCode: false },
  { header: "DapAnDung", key: "dap_an_dung", width: 18, isCode: true },
  { header: "GiaiThich", key: "giai_thich", width: 32, isCode: false },
  { header: "DiemMacDinh", key: "diem_mac_dinh", width: 14, isCode: false },
  { header: "NguonThamKhao", key: "nguon_tham_khao", width: 26, isCode: false },
  { header: "GhiChu", key: "ghi_chu", width: 24, isCode: false },
] as const;

function styleHeaderRow(sheet: ExcelJS.Worksheet, colCount: number) {
  const headerRow = sheet.getRow(1);
  headerRow.height = 26;
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  headerRow.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  for (let c = 1; c <= colCount; c++) {
    const cell = headerRow.getCell(c);
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E3A8A" },
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  }
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: colCount },
  };
}

export class ExcelTemplateService {
  async generateDynamicTemplateBuffer(): Promise<Buffer> {
    const [allClasses, allSubjects, allLessons, allTopics] = await Promise.all([
      classesRepo.list(),
      subjectsRepo.list(),
      curriculumRepo.listLessons(),
      curriculumRepo.listTopics(),
    ]);

    const activeDepartments = allClasses
      .filter((c) => c.node_type === "SECTOR" && c.status === "ACTIVE")
      .sort((a, b) => a.sort_order - b.sort_order);

    const deptById = new Map(activeDepartments.map((d) => [d.id, d]));

    const activeClasses = allClasses
      .filter((c) => c.node_type === "CLASS" && c.status === "ACTIVE")
      .sort((a, b) => a.sort_order - b.sort_order);

    const classById = new Map(activeClasses.map((c) => [c.id, c]));

    const activeLessons = allLessons
      .filter((l) => l.status === "ACTIVE" && classById.has(l.class_id))
      .sort((a, b) => {
        const ca = classById.get(a.class_id)?.sort_order ?? 0;
        const cb = classById.get(b.class_id)?.sort_order ?? 0;
        if (ca !== cb) return ca - cb;
        return a.lesson_number - b.lesson_number;
      });

    const activeSubjects = allSubjects.filter((s) => s.status === "ACTIVE");

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "CHURCH GV";
    workbook.created = new Date();

    // -------------------------------------------------------------------------
    // SHEET 1: HUONG_DAN
    // -------------------------------------------------------------------------
    const guideSheet = workbook.addWorksheet("HUONG_DAN");
    guideSheet.columns = [
      { header: "Mục", key: "section", width: 28 },
      { header: "Hướng dẫn chi tiết", key: "detail", width: 92 },
    ];
    styleHeaderRow(guideSheet, 2);

    const guideRows: Array<[string, string]> = [
      [
        "1. Mục đích file mẫu",
        "File mẫu này được tạo trực tiếp từ dữ liệu thật (Ngành, Lớp, Môn học, Bài học) của hệ thống CHURCH GV để nhập hàng loạt câu hỏi giáo lý.",
      ],
      [
        "2. Sheet nhập dữ liệu chính",
        "Chỉ nhập câu hỏi vào sheet DANH_SACH_CAU_HO từ dòng số 2 trở đi. Không đổi tên sheet và không xóa hoặc đổi tên các cột tiêu đề ở dòng 1.",
      ],
      [
        "3. Bắt buộc Ngành → Lớp → Bài học",
        "Mỗi dòng câu hỏi BẮT BUỘC có MaNganh, MaLop và MaBaiHoc hợp lệ. MaLop phải thuộc đúng MaNganh; MaBaiHoc phải thuộc đúng MaLop.",
      ],
      [
        "4. Gắn nhiều bài học cho 1 câu hỏi",
        "Nếu 1 câu hỏi liên quan đến nhiều bài học cùng lớp, nhập các MaBaiHoc cách nhau bằng dấu chấm phẩy (;). Ví dụ: CHIEN_CON_1_BAI_01;CHIEN_CON_1_BAI_02",
      ],
      [
        "5. Tra cứu mã chính xác",
        "Mở các sheet DANH_MUC_NGANH, DANH_MUC_LOP, DANH_MUC_BAI_HOC, DANH_MUC_LOAI_CAU_HO để sao chép đúng mã.",
      ],
      [
        "6. Quy tắc đáp án",
        "SINGLE_CHOICE / TRUE_FALSE: nhập đúng 1 ký tự (VD: A). MULTIPLE_CHOICE: nhập nhiều ký tự cách nhau bằng dấu phẩy (VD: A,C). SHORT_ESSAY / LONG_ESSAY / FILL_IN_BLANK: nhập đáp án mẫu vào cột DapAnDung.",
      ],
      [
        "7. Quy trình phê duyệt",
        "Toàn bộ câu hỏi nhập từ Excel sẽ tự động vào hàng chờ phê duyệt (Chờ duyệt). Hệ thống tuyệt đối không tự phê duyệt câu hỏi.",
      ],
    ];
    for (const [section, detail] of guideRows) {
      const row = guideSheet.addRow({ section, detail });
      row.alignment = { vertical: "top", wrapText: true };
      row.getCell(1).font = { bold: true };
    }

    // -------------------------------------------------------------------------
    // SHEET 2: DANH_SACH_CAU_HOI (21 columns)
    // -------------------------------------------------------------------------
    const mainSheet = workbook.addWorksheet(MAIN_SHEET_NAME);
    mainSheet.columns = MAIN_SHEET_COLUMNS.map((c) => ({
      header: c.header,
      key: c.key,
      width: c.width,
    }));
    styleHeaderRow(mainSheet, MAIN_SHEET_COLUMNS.length);

    // Format code columns as Text ('@') so Excel never strips leading zeros
    MAIN_SHEET_COLUMNS.forEach((col, idx) => {
      if (col.isCode) {
        mainSheet.getColumn(idx + 1).numFmt = "@";
      }
    });

    // Add 1 realistic example row using real DB data when available
    const sampleLesson = activeLessons[0];
    const sampleClass = sampleLesson
      ? classById.get(sampleLesson.class_id)
      : activeClasses[0] ?? activeDepartments[0];
    const sampleDept = sampleClass?.parent_id
      ? deptById.get(sampleClass.parent_id)
      : activeDepartments[0] ?? sampleClass;
    const sampleSubject = sampleLesson
      ? activeSubjects.find((s) => s.id === sampleLesson.subject_id) ?? activeSubjects[0]
      : activeSubjects[0];

    const sampleTopic = allTopics.find(
      (t) => t.status === "ACTIVE" && t.subject_id === (sampleSubject?.id ?? "sub_giao_ly")
    ) ?? allTopics.find((t) => t.status === "ACTIVE");

    if (sampleClass && sampleDept) {
      const sampleLessonCode = sampleLesson
        ? buildLessonCode(sampleClass.code, sampleLesson.lesson_number, sampleLesson.id)
        : "";
      const effectiveSubject = sampleSubject ?? FIXED_SYSTEM_SUBJECTS[0];
      mainSheet.addRow({
        stt: 1,
        ma_nganh: sampleDept.code,
        ten_nganh: sampleDept.name,
        ma_lop: sampleClass.code,
        ten_lop: sampleClass.name,
        ma_mon_hoc: effectiveSubject.code,
        ten_mon_hoc: effectiveSubject.name,
        ma_chu_de: sampleTopic?.code ?? "",
        ten_chu_de: sampleTopic?.name ?? "",
        ma_bai_hoc: sampleLessonCode,
        loai_cau_hoi: "SINGLE_CHOICE",
        muc_do: "REMEMBER",
        noi_dung_cau_hoi: "Có bao nhiêu Bí tích trong Giáo hội Công giáo?",
        dap_an_a: "5 Bí tích",
        dap_an_b: "7 Bí tích",
        dap_an_c: "10 Bí tích",
        dap_an_d: "12 Bí tích",
        dap_an_e: "",
        dap_an_dung: "B",
        giai_thich: "Giáo hội Công giáo có 7 Bí tích do Chúa Giêsu thiết lập.",
        diem_mac_dinh: 1,
        nguon_tham_khao: "Sách Giáo Lý Công Giáo số 1113",
        ghi_chu: "Dòng ví dụ - có thể sửa hoặc xóa trước khi nhập",
      });
    }

    // -------------------------------------------------------------------------
    // SHEET 3: DANH_MUC_NGANH
    // -------------------------------------------------------------------------
    const deptSheet = workbook.addWorksheet("DANH_MUC_NGANH");
    deptSheet.columns = [
      { header: "MaNganh", key: "code", width: 20 },
      { header: "TenNganh", key: "name", width: 30 },
      { header: "TrangThai", key: "status", width: 16 },
    ];
    styleHeaderRow(deptSheet, 3);
    deptSheet.getColumn(1).numFmt = "@";
    for (const d of activeDepartments) {
      deptSheet.addRow({
        code: d.code,
        name: d.name,
        status: "Đang hoạt động",
      });
    }

    // -------------------------------------------------------------------------
    // SHEET 4: DANH_MUC_LOP
    // -------------------------------------------------------------------------
    const classSheet = workbook.addWorksheet("DANH_MUC_LOP");
    classSheet.columns = [
      { header: "MaLop", key: "code", width: 22 },
      { header: "TenLop", key: "name", width: 28 },
      { header: "MaNganh", key: "dept_code", width: 20 },
      { header: "TenNganh", key: "dept_name", width: 26 },
      { header: "TrangThai", key: "status", width: 16 },
    ];
    styleHeaderRow(classSheet, 5);
    classSheet.getColumn(1).numFmt = "@";
    classSheet.getColumn(3).numFmt = "@";
    for (const c of activeClasses) {
      const dept = c.parent_id ? deptById.get(c.parent_id) : undefined;
      classSheet.addRow({
        code: c.code,
        name: c.name,
        dept_code: dept?.code ?? "",
        dept_name: dept?.name ?? "",
        status: "Đang hoạt động",
      });
    }

    // -------------------------------------------------------------------------
    // SHEET 5: DANH_MUC_MON_HOC (Exactly 2 fixed system subjects)
    // -------------------------------------------------------------------------
    const subjectSheet = workbook.addWorksheet("DANH_MUC_MON_HOC");
    subjectSheet.columns = [
      { header: "MaMonHoc", key: "code", width: 20 },
      { header: "TenMonHoc", key: "name", width: 28 },
    ];
    styleHeaderRow(subjectSheet, 2);
    subjectSheet.getColumn(1).numFmt = "@";
    for (const fixedSub of FIXED_SYSTEM_SUBJECTS) {
      subjectSheet.addRow({
        code: fixedSub.code,
        name: fixedSub.name,
      });
    }

    // -------------------------------------------------------------------------
    // SHEET 6: DANH_MUC_CHU_DE (Topics mapped to Subject)
    // -------------------------------------------------------------------------
    const topicSheet = workbook.addWorksheet("DANH_MUC_CHU_DE");
    topicSheet.columns = [
      { header: "MaChuDe", key: "code", width: 22 },
      { header: "TenChuDe", key: "name", width: 34 },
      { header: "MaMonHoc", key: "subject_code", width: 18 },
      { header: "TenMonHoc", key: "subject_name", width: 22 },
      { header: "TrangThai", key: "status", width: 16 },
    ];
    styleHeaderRow(topicSheet, 5);
    topicSheet.getColumn(1).numFmt = "@";
    topicSheet.getColumn(3).numFmt = "@";
    const subjectById = new Map(allSubjects.map((s) => [s.id, s]));
    for (const t of allTopics.filter((x) => x.status === "ACTIVE")) {
      const sub = subjectById.get(t.subject_id) ?? resolveFixedSubject(t.subject_id);
      topicSheet.addRow({
        code: t.code,
        name: t.name,
        subject_code: sub?.code ?? "",
        subject_name: sub?.name ?? "",
        status: "Đang hoạt động",
      });
    }

    // -------------------------------------------------------------------------
    // SHEET 7: DANH_MUC_BAI_HOC
    // -------------------------------------------------------------------------
    const lessonSheet = workbook.addWorksheet("DANH_MUC_BAI_HOC");
    lessonSheet.columns = [
      { header: "MaBaiHoc", key: "code", width: 28 },
      { header: "SoBai", key: "lesson_number", width: 10 },
      { header: "TenBaiHoc", key: "title", width: 38 },
      { header: "Chuong", key: "chapter", width: 26 },
      { header: "MaLop", key: "class_code", width: 20 },
      { header: "TenLop", key: "class_name", width: 24 },
      { header: "MaNganh", key: "dept_code", width: 18 },
      { header: "TenNganh", key: "dept_name", width: 22 },
      { header: "TrangThai", key: "status", width: 16 },
    ];
    styleHeaderRow(lessonSheet, 9);
    lessonSheet.getColumn(1).numFmt = "@";
    lessonSheet.getColumn(5).numFmt = "@";
    lessonSheet.getColumn(7).numFmt = "@";

    for (const l of activeLessons) {
      const cls = classById.get(l.class_id);
      if (!cls) continue;
      const dept = cls.parent_id ? deptById.get(cls.parent_id) : undefined;
      lessonSheet.addRow({
        code: buildLessonCode(cls.code, l.lesson_number, l.id),
        lesson_number: l.lesson_number,
        title: l.title,
        chapter: l.chapter_name,
        class_code: cls.code,
        class_name: cls.name,
        dept_code: dept?.code ?? "",
        dept_name: dept?.name ?? "",
        status: "Đang hoạt động",
      });
    }

    // -------------------------------------------------------------------------
    // SHEET 6: DANH_MUC_LOAI_CAU_HOI
    // -------------------------------------------------------------------------
    const refSheet = workbook.addWorksheet("DANH_MUC_LOAI_CAU_HOI");
    refSheet.columns = [
      { header: "Nhom", key: "group", width: 18 },
      { header: "Ma", key: "code", width: 22 },
      { header: "TenTiengViet", key: "label", width: 32 },
      { header: "GhiChu", key: "note", width: 44 },
    ];
    styleHeaderRow(refSheet, 4);
    refSheet.getColumn(2).numFmt = "@";

    const refRows: Array<[string, string, string, string]> = [
      ["Loại câu hỏi", "SINGLE_CHOICE", "Trắc nghiệm 1 đáp án", "DapAnDung: 1 chữ cái (A/B/C/D/E)"],
      ["Loại câu hỏi", "MULTIPLE_CHOICE", "Trắc nghiệm nhiều đáp án", "DapAnDung: nhiều chữ cái cách dấu phẩy (VD: A,C)"],
      ["Loại câu hỏi", "TRUE_FALSE", "Đúng / Sai", "DapAnA=Đúng, DapAnB=Sai, DapAnDung=A hoặc B"],
      ["Loại câu hỏi", "FILL_IN_BLANK", "Điền vào chỗ trống", "Nhập đáp án đúng vào cột DapAnDung"],
      ["Loại câu hỏi", "MATCHING", "Nối cột", "Mỗi phương án dạng: Vế trái => Vế phải"],
      ["Loại câu hỏi", "SHORT_ESSAY", "Tự luận ngắn", "Nhập đáp án mẫu / hướng dẫn chấm vào DapAnDung hoặc GiaiThich"],
      ["Loại câu hỏi", "LONG_ESSAY", "Tự luận dài", "Nhập đáp án mẫu / hướng dẫn chấm vào DapAnDung hoặc GiaiThich"],
      ["Mức độ", "REMEMBER", "Nhận biết", "Mức nhận thức 1"],
      ["Mức độ", "UNDERSTAND", "Thông hiểu", "Mức nhận thức 2"],
      ["Mức độ", "APPLY", "Vận dụng", "Mức nhận thức 3"],
      ["Mức độ", "ANALYZE", "Vận dụng cao", "Mức nhận thức 4"],
    ];
    for (const [group, code, label, note] of refRows) {
      refSheet.addRow({ group, code, label, note });
    }
    for (const s of activeSubjects) {
      refSheet.addRow({
        group: "Môn học",
        code: s.code,
        label: s.name,
        note: "Dùng cho cột MaMonHoc",
      });
    }

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  async generateErrorReportBuffer(
    errorRows: Array<{
      rowNumber: number;
      ma_nganh: string;
      ma_lop: string;
      ma_mon_hoc: string;
      ma_bai_hoc: string;
      loai_cau_hoi: string;
      muc_do: string;
      noi_dung_cau_hoi: string;
      dap_an_dung: string;
      errors: string[];
    }>
  ): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("DANH_SACH_DONG_LOI");
    sheet.columns = [
      { header: "DongSo", key: "rowNumber", width: 10 },
      { header: "MaNganh", key: "ma_nganh", width: 16 },
      { header: "MaLop", key: "ma_lop", width: 18 },
      { header: "MaMonHoc", key: "ma_mon_hoc", width: 16 },
      { header: "MaBaiHoc", key: "ma_bai_hoc", width: 26 },
      { header: "LoaiCauHoi", key: "loai_cau_hoi", width: 18 },
      { header: "MucDo", key: "muc_do", width: 14 },
      { header: "NoiDungCauHoi", key: "noi_dung_cau_hoi", width: 42 },
      { header: "DapAnDung", key: "dap_an_dung", width: 16 },
      { header: "LyDoLoi", key: "errors", width: 56 },
    ];
    styleHeaderRow(sheet, 10);

    for (const item of errorRows) {
      const row = sheet.addRow({
        rowNumber: item.rowNumber,
        ma_nganh: item.ma_nganh,
        ma_lop: item.ma_lop,
        ma_mon_hoc: item.ma_mon_hoc,
        ma_bai_hoc: item.ma_bai_hoc,
        loai_cau_hoi: item.loai_cau_hoi,
        muc_do: item.muc_do,
        noi_dung_cau_hoi: item.noi_dung_cau_hoi,
        dap_an_dung: item.dap_an_dung,
        errors: item.errors.join(" | "),
      });
      row.alignment = { vertical: "top", wrapText: true };
      const errCell = row.getCell(10);
      errCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFEE2E2" },
      };
      errCell.font = { color: { argb: "FF991B1B" } };
    }

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }
}

export const excelTemplateService = new ExcelTemplateService();
