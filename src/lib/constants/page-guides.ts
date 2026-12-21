import type { GuidePanelProps } from "@/components/shared/guide-panel";

export type PageGuideKey =
  | "dashboard"
  | "classes"
  | "subjects"
  | "curriculum"
  | "questions"
  | "myQuestions"
  | "approvals"
  | "approvalsEscalated"
  | "aiCenter"
  | "outlines"
  | "blueprints"
  | "examsCreate"
  | "exams"
  | "examEditor"
  | "reports"
  | "auditLogs"
  | "admin"
  | "settings"
  | "profile";

/**
 * Static, accurate usage guides mapped 1-to-1 to active routes in CHURCH GV.
 * Frontend-only configuration (zero database, zero API, zero AI).
 */
export const PAGE_GUIDES: Record<
  PageGuideKey,
  Omit<GuidePanelProps, "defaultCollapsed" | "className">
> = {
  dashboard: {
    title: "Hướng dẫn sử dụng Tổng quan",
    description:
      "Màn hình Tổng quan giúp bạn nắm nhanh số lượng câu hỏi, hồ sơ chờ phê duyệt, đề thi đã tạo và truy cập nhanh các chức năng chính theo đúng vai trò được phân quyền.",
    steps: [
      "Xem các thẻ chỉ số nhanh ở phía trên để nắm tình hình Ngân hàng câu hỏi và hàng chờ phê duyệt.",
      "Chọn chức năng cần làm tại khung Lối tắt nghiệp vụ (Ngân hàng câu hỏi, Trung tâm Phê duyệt, Tạo đề thi, Trung tâm AI).",
      "Theo dõi các hoạt động gần nhất tại bảng Nhật ký hoạt động bên phải.",
    ],
    note: "Đề thi chính thức chỉ sử dụng những câu hỏi đã được phê duyệt. Các nút chức năng sẽ hiển thị tự động theo phân quyền tài khoản của bạn.",
    result:
      "Giúp bạn định hướng nhanh công việc cần xử lý ngay khi đăng nhập.",
  },

  classes: {
    title: "Hướng dẫn quản lý Ngành & Lớp học",
    description:
      "Chức năng này dùng để tổ chức Ngành, tạo các Lớp trực thuộc Ngành và gắn sẵn bộ Chương trình Giáo Lý Hiệp Thông 1 – 12 cho từng Lớp.",
    steps: [
      "Chọn loại cần tạo: Ngành (cấp cha) hoặc Lớp học (cấp con).",
      "Nếu tạo Lớp, chọn Ngành trực thuộc, nhập Mã lớp, Tên lớp và chọn Chương trình học (Giáo Lý Hiệp Thông 1 – 12) + Môn học áp dụng.",
      "Bấm Tạo mới để lưu lớp và tự động đồng bộ toàn bộ bài học Hiệp Thông vào lớp đó.",
      "Tại danh sách bên dưới, có thể đổi trạng thái Hoạt động / Lưu trữ khi cần.",
    ],
    note: "Mọi Lớp học bắt buộc phải thuộc một Ngành hợp lệ. Các bài học của Lớp sẽ tự động hiển thị tại màn hình Thêm câu hỏi và Tạo đề thi.",
    result:
      "Ngành, Lớp và bộ bài học Giáo Lý Hiệp Thông tương ứng được lưu ngay và sẵn sàng sử dụng trên toàn hệ thống.",
  },

  subjects: {
    title: "Hướng dẫn quản lý Môn học",
    description:
      "Quản lý các môn học giảng dạy (Giáo lý Căn bản, Kinh Thánh, Sinh hoạt...) và gắn nhóm nội dung tương ứng cho quy trình xét duyệt.",
    steps: [
      "Nhập Mã môn, Tên môn học và chọn Nhóm nội dung phù hợp (Giáo lý, Kinh Thánh, Thần học hoặc Kiến thức chung).",
      "Đánh dấu chọn các Ngành / Lớp áp dụng môn học này.",
      "Bấm Lưu môn học để hoàn tất.",
    ],
    note: "Các môn thuộc nhóm Giáo lý, Kinh Thánh hoặc Thần học sẽ tự động áp dụng quy trình phê duyệt 2 cấp (Huynh trưởng cấp cao Bước 1 → Cha phê duyệt Bước 2).",
    result:
      "Môn học sẵn sàng để tạo Bài học, Chủ đề, Câu hỏi và Ma trận đề thi.",
  },

  curriculum: {
    title: "Hướng dẫn Chương trình học & Năm học",
    description:
      "Tra cứu Chương trình Chuẩn Cố định Giáo Lý Hiệp Thông 1 – 12 (theo TGP Sài Gòn) và quản lý danh sách Năm học.",
    steps: [
      "Chọn các nút Hiệp Thông 1 → 12 để xem danh sách bài học (Gặp gỡ) chuẩn theo sách giáo lý.",
      "Để gắn chương trình Hiệp Thông cho một lớp mới, vào mục Ngành & Lớp học khi tạo lớp.",
      "Ở phần Năm học bên dưới, nhập Mã năm học, Tên năm học, Ngày bắt đầu & Ngày kết thúc rồi bấm Lưu Năm học.",
      "Sử dụng nút Sửa hoặc Xóa trên từng dòng Năm học khi cần điều chỉnh.",
    ],
    note: "Chương trình Giáo Lý Hiệp Thông 1 – 12 là danh mục chuẩn cố định toàn hệ thống, không thêm/sửa bài học tùy ý.",
    result:
      "Năm học và khung chương trình chuẩn luôn thống nhất trên toàn hệ thống.",
  },

  questions: {
    title: "Hướng dẫn sử dụng Ngân hàng câu hỏi",
    description:
      "Chức năng này giúp bạn tìm kiếm, xem chi tiết, soạn mới, nhập Excel hàng loạt và theo dõi trạng thái phê duyệt của toàn bộ câu hỏi giáo lý.",
    steps: [
      "Chọn bộ lọc Ngành → Lớp → Môn học → Bài học (Hiệp Thông của lớp đó), sau đó bấm Lọc câu hỏi để hiển thị danh sách.",
      "Bấm Tạo câu hỏi mới để thêm từng câu: chọn Ngành → Lớp → Môn học → Bài học trong Hiệp Thông đã gắn cho lớp đó, nhập nội dung, đáp án và giải thích.",
      "Hoặc bấm Import Excel / CSV để tải file mẫu và nhập nhiều câu hỏi cùng lúc.",
      "Kiểm tra kỹ nội dung, đáp án đúng, rồi bấm Lưu bản nháp hoặc Lưu & Gửi phê duyệt.",
      "Nhấn vào biểu tượng xem chi tiết để theo dõi lịch sử phiên bản và nhật ký phê duyệt.",
    ],
    note: "Câu hỏi mới tạo chỉ ở trạng thái Bản nháp hoặc Chờ duyệt, không vào thẳng ngân hàng chính thức. Khi chỉnh sửa câu hỏi đã duyệt, hệ thống tạo phiên bản mới chờ duyệt lại và giữ nguyên bản đã duyệt cũ.",
    result:
      "Câu hỏi sau khi được phê duyệt chính thức sẽ xuất hiện trong kho để tạo đề thi.",
  },

  myQuestions: {
    title: "Hướng dẫn theo dõi Câu hỏi của tôi",
    description:
      "Nơi tổng hợp riêng các câu hỏi do chính bạn soạn thảo để dễ dàng chỉnh sửa các câu bị yêu cầu sửa và gửi xét duyệt.",
    steps: [
      "Kiểm tra cột Trạng thái duyệt của từng câu hỏi (Bản nháp, Chờ duyệt, Cần chỉnh sửa, Đã phê duyệt, Bị từ chối).",
      "Với câu ở trạng thái Bản nháp hoặc Cần chỉnh sửa, bấm Sửa để cập nhật theo góp ý của người duyệt.",
      "Sau khi hoàn thiện, bấm nút Gửi phê duyệt để chuyển lên Huynh trưởng cấp cao xem xét.",
    ],
    note: "Giáo lý viên không thể tự phê duyệt câu hỏi do chính mình tạo hoặc gửi. Khi câu hỏi có kết quả duyệt, hệ thống sẽ gửi thông báo và email kết quả về tài khoản của bạn.",
    result:
      "Giúp bạn kiểm soát toàn bộ tiến độ xét duyệt câu hỏi mình đóng góp mà không bỏ sót góp ý.",
  },

  approvals: {
    title: "Hướng dẫn Phê duyệt câu hỏi",
    description:
      "Trung tâm kiểm duyệt dành cho Huynh trưởng cấp cao, Quản trị giáo dục và Cha để thẩm định chất lượng câu hỏi trước khi đưa vào Ngân hàng chính thức.",
    steps: [
      "Lọc danh sách hàng chờ bên trái theo Bước duyệt hoặc Ngành → Lớp.",
      "Nhấn chọn một câu hỏi để xem đầy đủ nội dung, phương án đáp án, giải thích, nguồn tham khảo và trạng thái gửi email.",
      "Kiểm tra độ chính xác giáo lý/Kinh Thánh và nhập nhận xét vào ô Nhận xét / Lý do.",
      "Chọn hành động phù hợp: Phê duyệt, Yêu cầu chỉnh sửa, Từ chối, hoặc bấm Chuyển lên Cha – Phê duyệt cấp cao (bắt buộc nhập lý do) nếu câu hỏi khó hoặc cần Cha thẩm định.",
    ],
    note: "Bắt buộc nhập lý do khi Từ chối, Yêu cầu chỉnh sửa hoặc Chuyển lên Cha. Hành động Chuyển lên Cha không phải là phê duyệt câu hỏi. Nội dung Giáo lý / Kinh Thánh / Thần học bắt buộc qua 2 cấp duyệt.",
    result:
      "Quyết định được ghi nhận bất biến vào lịch sử phê duyệt và tự động gửi email kết quả về Giáo lý viên (hoặc gửi email tới Cha khi chuyển cấp).",
  },

  approvalsEscalated: {
    title: "Hướng dẫn Phê duyệt Cấp cao (Cha)",
    description:
      "Trang chuyên biệt dành riêng cho Cha phê duyệt để xem xét các câu hỏi được Huynh trưởng cấp cao chuyển lên thẩm định.",
    steps: [
      "Lọc danh sách yêu cầu chuyển cấp theo Trạng thái, Người chuyển, Chủ đề, Ngành → Lớp hoặc khoảng thời gian.",
      "Chọn một yêu cầu ở cột trái để đọc nội dung câu hỏi, đáp án đề xuất, lý do chuyển cấp và lịch sử xử lý cấp 1.",
      "Nhập nhận xét chuyên môn của Cha (bắt buộc nếu Từ chối hoặc Yêu cầu chỉnh sửa).",
      "Bấm Phê duyệt chính thức, Yêu cầu chỉnh sửa hoặc Từ chối để hoàn tất.",
    ],
    note: "Chỉ tài khoản có vai trò Cha phê duyệt (hoặc Quản trị tối cao) mới có quyền truy cập và xử lý tại trang này.",
    result:
      "Câu hỏi được phê duyệt chính thức sẽ vào ngay Ngân hàng câu hỏi để lập đề thi và gửi email thông báo kết quả cho Giáo lý viên.",
  },

  aiCenter: {
    title: "Hướng dẫn sử dụng Trung tâm AI",
    description:
      "Tích hợp các trợ lý AI chuyên biệt hỗ trợ soạn thảo câu hỏi nháp, kiểm tra chất lượng & trùng lặp, tra cứu Kinh Thánh – Giáo lý, đọc tài liệu và đề xuất ma trận/đề thi.",
    steps: [
      "Chọn tab công cụ bạn cần ở thanh trên: Tạo & Kiểm tra câu hỏi (gồm kiểm tra trùng lặp), Tri thức & Kinh Thánh, Tạo đề & Ma trận, Phân tích & Hỏi đáp.",
      "Với Tạo câu hỏi AI: chọn đúng Ngành → Lớp → Môn học → Chủ đề, nhập yêu cầu và bấm Tạo câu hỏi.",
      "Rà soát kỹ từng câu AI gợi ý, bỏ chọn câu chưa đạt rồi bấm Lưu bản nháp.",
      "Vào mục Câu hỏi của tôi để kiểm tra lần cuối và gửi phê duyệt theo đúng quy trình.",
    ],
    note: "AI chỉ đóng vai trò trợ lý hỗ trợ soạn thảo và rà soát — AI tuyệt đối không tự phê duyệt câu hỏi và không thay thế thẩm quyền kiểm duyệt của Huynh trưởng và Cha.",
    result:
      "Tiết kiệm thời gian soạn câu hỏi, phát hiện câu trùng lặp sớm và tra cứu tài liệu giáo lý chính xác hơn.",
  },

  outlines: {
    title: "Hướng dẫn tạo & in Đề cương ôn tập (A4)",
    description:
      "Rút ngẫu nhiên bộ câu hỏi ôn tập đã phê duyệt theo các Bài học của từng lớp để in khổ A4 phát cho thiếu nhi học và dùng làm nguồn tạo đề thi.",
    steps: [
      "Nhập Tên Đề cương, chọn Ngành → Lớp (hệ thống tự hiển thị lớp đang học Giáo Lý Hiệp Thông mấy), rồi chọn Môn học.",
      "Tích chọn các Bài học đưa vào đề cương (ví dụ Bài 1 đến Bài 12).",
      "Nhập số lượng câu cần rút ngẫu nhiên: Trắc nghiệm (VD: 20), Tự luận (VD: 6) và Câu Kinh (VD: 3).",
      "Bấm Tạo Đề cương ngẫu nhiên để hệ thống rút câu hỏi đã phê duyệt và lưu vào danh sách.",
      "Bấm Xem & In A4 để in bản phát cho thiếu nhi ôn tập (hoặc bật Hiện đáp án để in bản cho Giáo lý viên).",
    ],
    note: "Hệ thống chỉ rút từ các câu hỏi đã được phê duyệt chính thức thuộc đúng các bài học đã chọn.",
    result:
      "Đề cương vừa dùng để in A4 cho thiếu nhi học, vừa dùng làm bộ câu hỏi nguồn khi tạo đề thi theo Ma trận.",
  },

  blueprints: {
    title: "Hướng dẫn xây dựng Ma trận đề thi",
    description:
      "Cấu hình nhanh số lượng câu và số điểm theo từng nhóm Loại câu hỏi (Trắc nghiệm, Tự luận, Câu Kinh) cho kỳ thi.",
    steps: [
      "Nhập Mã ma trận, Tên ma trận, chọn Ngành → Lớp → Môn học và Loại đề.",
      "Nhập Tổng điểm mục tiêu và Thời gian làm bài (phút).",
      "Cấu hình các dòng Loại câu hỏi (Trắc nghiệm, Tự luận, Câu Kinh), Số câu và Điểm / câu sao cho tổng điểm khớp mục tiêu (VD: 10 Trắc nghiệm, 3 Tự luận, 1 Câu Kinh).",
      "Bấm Lưu Ma trận Đề thi, sau đó bấm Xác nhận Ma trận để kiểm tra số câu đã duyệt trong kho.",
      "Có thể bấm Sửa hoặc Xóa ma trận ngay trên danh sách bên dưới.",
    ],
    note: "Ma trận chỉ hiển thị Loại câu, Số câu và Số điểm để gọn nhẹ. Hệ thống chỉ đếm những câu hỏi đã được phê duyệt chính thức.",
    result:
      "Ma trận đạt trạng thái Đã xác nhận sẽ dùng ở Bước 4 của Tạo đề thi để rút câu hỏi từ Đề cương.",
  },

  examsCreate: {
    title: "Hướng dẫn Tạo đề thi từ Đề cương & Ma trận",
    description:
      "Khởi tạo đề thi chính thức (và nhiều mã đề hoán vị độc lập) bằng cách rút ngẫu nhiên từ Đề cương Ôn tập xuống đúng số câu của Ma trận.",
    steps: [
      "Bước 1: Nhập Tên đề thi, chọn Ngành → Lớp (hệ thống hiển thị cấp Hiệp Thông của lớp) và chọn Môn học.",
      "Bước 2: Chọn Rút từ Đề cương Ôn tập (khuyên dùng — lấy từ bộ 20 Trắc nghiệm, 6 Tự luận, 3 Câu Kinh đã tạo) hoặc Chọn trực tiếp theo Bài học.",
      "Bước 3: Thiết lập thời gian, tổng điểm, số mã đề (001, 002...) và tùy chọn đảo câu hỏi / đảo đáp án.",
      "Bước 4: Chọn Ma trận đề thi (VD: 10 Trắc nghiệm, 3 Tự luận, 1 Câu Kinh) để hệ thống rút ngẫu nhiên từ Đề cương xuống đúng cấu trúc Ma trận.",
      "Bước 5: Kiểm tra lại thông tin và bấm Tạo Đề thi & Mở Biên tập.",
    ],
    note: "Tuyệt đối chỉ lấy câu hỏi đã được phê duyệt. Sau khi tạo, nội dung câu hỏi trong đề được đóng băng (Snapshot) nên không bị thay đổi nếu ngân hàng câu hỏi cập nhật sau này.",
    result:
      "Đề thi mới được tạo xong và chuyển thẳng sang trang Biên tập để kiểm tra định dạng A4 và in hoặc xuất Word/PDF.",
  },

  exams: {
    title: "Hướng dẫn Quản lý đề thi",
    description:
      "Theo dõi toàn bộ đề thi đã tạo, số mã đề, trạng thái khóa đề và mở nhanh trang Biên tập hoặc In A4.",
    steps: [
      "Tìm đề thi theo danh sách phân trang bên dưới.",
      "Bấm Biên tập / Xuất đề để mở giao diện chỉnh sửa tiêu đề, sắp xếp câu hỏi và xuất Word/PDF.",
      "Hoặc bấm Tạo đề thi mới ở góc trên khi cần sinh đề cho kỳ thi mới.",
    ],
    note: "Mỗi đề thi lưu giữ nguyên vẹn Snapshot câu hỏi tại thời điểm tạo để bảo đảm tính nhất quán khi lưu trữ hoặc in lại.",
    result:
      "Quản lý tập trung lịch sử đề thi các kỳ kiểm tra của từng lớp, từng ngành.",
  },

  examEditor: {
    title: "Hướng dẫn Biên tập, Xuất file & In đề thi A4",
    description:
      "Kiểm tra định dạng đề thi trên khổ giấy A4 trực quan, chỉnh sửa tiêu đề khung thông tin, sắp xếp thứ tự câu hỏi, khóa đề và xuất Word/PDF hoặc in trực tiếp.",
    steps: [
      "Chọn Mã đề cần kiểm tra ở thanh phía trên (nếu đề có nhiều mã đề).",
      "Ở cột trái: chỉnh sửa Tiêu đề đề thi, Ngày thi, thứ tự câu hỏi hoặc bấm Lưu thay đổi.",
      "Quan sát cột phải (Xem trước chuẩn A4 210 × 297 mm) và vạch ngắt trang để kiểm tra bố cục trang 1, trang 2.",
      "Khi đã hài lòng, bấm Khóa đề để cố định nội dung, sau đó chọn loại tài liệu (Đề thi, Đáp án, Đề kèm đáp án...) và bấm DOCX, PDF hoặc In A4.",
    ],
    note: "Khi bấm In A4, hệ thống đã căn lề chuẩn A4 và tự động sang trang không cắt đôi câu hỏi — bạn chỉ cần nhấn In ngay.",
    result:
      "Nhận tệp Word (.docx), PDF (.pdf) hoặc bản in A4 chuẩn mẫu Nhà thờ, sẵn sàng phát cho học viên.",
  },

  reports: {
    title: "Hướng dẫn xem Thống kê & Báo cáo",
    description:
      "Tổng hợp các chỉ số về quy mô Ngân hàng câu hỏi theo Lớp/Môn/Độ khó, tiến độ phê duyệt, tỷ lệ duyệt và số lượng đề thi đã xuất bản.",
    steps: [
      "Quan sát các thẻ số liệu tổng quan ở đầu trang.",
      "Xem các bảng phân tích chi tiết theo từng Ngành/Lớp, Môn học, Mức độ nhận thức và người đóng góp.",
      "Dùng số liệu này để phát hiện những lớp/chủ đề đang thiếu câu hỏi đã duyệt và phân công giáo lý viên bổ sung.",
    ],
    note: "Số liệu báo cáo được tổng hợp trực tiếp từ dữ liệu thời gian thực của hệ thống.",
    result:
      "Giúp Ban Giáo Lý đánh giá đầy đủ chất lượng kho câu hỏi và lập kế hoạch bổ sung kịp thời.",
  },

  auditLogs: {
    title: "Hướng dẫn xem Nhật ký hoạt động",
    description:
      "Ghi nhận bất biến mọi thao tác quan trọng trong hệ thống (đăng nhập, soạn/duyệt/chuyển cấp câu hỏi, tạo đề, quản trị tài khoản) bằng tiếng Việt dễ đọc.",
    steps: [
      "Dùng ô tìm kiếm hoặc bộ lọc hành động để tra cứu nhanh một sự kiện cụ thể.",
      "Đọc cột Chi tiết để xem rõ người thực hiện, đối tượng tác động và thời gian.",
      "Sử dụng thanh phân trang ở cuối bảng để xem các trang nhật ký cũ hơn.",
    ],
    note: "Nhật ký hoạt động là bảng chỉ ghi thêm (bất biến), không ai có thể chỉnh sửa hoặc xóa nhằm bảo đảm minh bạch quản trị.",
    result:
      "Dễ dàng đối chiếu, kiểm tra và truy vết mọi thay đổi trên hệ thống khi cần.",
  },

  admin: {
    title: "Hướng dẫn Quản trị tài khoản & Phân quyền",
    description:
      "Dành cho Quản trị viên để thêm trước tài khoản Google, phân vai trò (Cha, Quản trị giáo dục, Huynh trưởng cấp cao, Giáo lý viên...) và kiểm soát trạng thái tài khoản.",
    steps: [
      "Tại mục Thêm tài khoản mới: nhập Email Google, Họ tên và chọn Vai trò phù hợp rồi bấm Thêm tài khoản.",
      "Trong danh sách tài khoản bên dưới, có thể đổi Vai trò hoặc Khóa / Mở khóa tài khoản khi cần.",
      "Kiểm tra cột Lần đăng nhập gần nhất để nắm tình hình sử dụng thực tế.",
    ],
    note: "Tài khoản Google mới tự đăng nhập lần đầu không bao giờ tự động nhận quyền Admin. Người dùng bị khóa sẽ bị chặn truy cập ngay lập tức ở backend.",
    result:
      "Phân quyền chặt chẽ, bảo đảm đúng người đúng vai trò trong quy trình xét duyệt và tạo đề.",
  },

  settings: {
    title: "Hướng dẫn Cài đặt hệ thống, Email & Sao lưu",
    description:
      "Cấu hình thông báo Email phê duyệt (bật/tắt, người gửi, kiểm tra kết nối, xem lịch sử & gửi lại email lỗi), tải bản sao lưu toàn bộ dữ liệu và xem tham số hệ thống.",
    steps: [
      "Tại mục Cấu hình Thông báo Email: bật/tắt gửi email tự động, nhập địa chỉ người gửi rồi bấm Lưu cấu hình Email.",
      "Bấm Kiểm tra kết nối để gửi thử 1 email xác nhận nhà cung cấp đang hoạt động tốt.",
      "Nếu có email gửi thất bại trong Lịch sử gửi Email, bấm Gửi lại (không tạo thêm yêu cầu duyệt trùng).",
      "Tại mục Sao lưu Toàn bộ Dữ liệu: bấm Tải bản sao lưu dữ liệu định kỳ để lưu trữ an toàn.",
    ],
    note: "Khóa bí mật Email API luôn được lưu trong biến môi trường máy chủ (không lưu trong Google Sheets và không hiển thị trên trình duyệt).",
    result:
      "Hệ thống vận hành ổn định, thông báo email thông suốt và dữ liệu luôn có bản sao lưu kiểm tra toàn vẹn.",
  },

  profile: {
    title: "Hướng dẫn Hồ sơ cá nhân",
    description:
      "Xem thông tin tài khoản Google đang đăng nhập, vai trò hiện tại, phạm vi lớp phụ trách và cập nhật thông tin cá nhân được phép.",
    steps: [
      "Kiểm tra Họ và tên, Email Google, Vai trò và trạng thái tài khoản.",
      "Chỉnh sửa thông tin cá nhân được phép (Họ tên, số điện thoại) rồi bấm Lưu thay đổi.",
    ],
    note: "Email Google và Vai trò quản trị không thể tự thay đổi; vui lòng liên hệ Quản trị viên nếu cần điều chỉnh quyền.",
    result:
      "Thông tin hiển thị cá nhân của bạn được cập nhật đồng bộ trên toàn hệ thống.",
  },
};

