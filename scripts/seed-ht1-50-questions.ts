/**
 * Seeds 50 APPROVED questions (10 per lesson x 5 lessons: HT 1 - Gặp gỡ 1 to Gặp gỡ 5)
 * for Lớp Chiên Con 1 directly into Google Sheets using batch insertMany (<= 4 write requests).
 * Mix per lesson: 7 Trắc nghiệm (SINGLE_CHOICE) + 2 Tự luận (SHORT_ESSAY) + 1 Câu Kinh (PASSAGE_SCRIPTURE).
 * Total: 35 Trắc nghiệm + 10 Tự luận + 5 Câu Kinh = 50 questions.
 * Usage: npx.cmd tsx scripts/seed-ht1-50-questions.ts
 */
import fs from "fs";
import path from "path";
import { computeQuestionHash } from "../src/lib/db/question-repositories";
import { GoogleSheetsStore } from "../src/lib/db/sheets-store";
import type { RowObject } from "../src/lib/db/store";
import { createId, nowIso } from "../src/lib/utils";

for (const file of [".env.local", ".env"]) {
  const fullPath = path.join(process.cwd(), file);
  if (fs.existsSync(fullPath) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(fullPath);
  }
}

interface SeedItem {
  lessonNumber: 1 | 2 | 3 | 4 | 5;
  type: "SINGLE_CHOICE" | "SHORT_ESSAY" | "PASSAGE_SCRIPTURE";
  difficulty: "REMEMBER" | "UNDERSTAND";
  stem: string;
  options?: [string, string, string, string];
  correctIdx?: 0 | 1 | 2 | 3;
  answerText?: string;
  explanation: string;
  source: string;
}

const QUESTIONS_DATA: SeedItem[] = [
  // =========================================================================
  // HT 1 - Gặp gỡ 1: Chúa Giêsu muốn con đến với Chúa (10 câu)
  // =========================================================================
  {
    lessonNumber: 1,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Khi các môn đệ ngăn cản không cho trẻ em đến gần, Chúa Giêsu đã nói gì?",
    options: [
      "Hãy để trẻ em đến với Thầy, đừng ngăn cấm chúng",
      "Hãy bảo trẻ em đứng chờ bên ngoài",
      "Chỉ người lớn mới được vào nghe giảng",
      "Hãy đưa trẻ em về nhà trước",
    ],
    correctIdx: 0,
    explanation: "Chúa Giêsu yêu thương trẻ nhỏ và mời gọi các em đến với Ngài.",
    source: "Mc 10,14",
  },
  {
    lessonNumber: 1,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Theo lời Chúa Giêsu, Nước Thiên Chúa thuộc về những ai?",
    options: [
      "Những người giàu có",
      "Những người giống như trẻ nhỏ",
      "Những người khỏe mạnh nhất",
      "Những người có nhiều quyền thế",
    ],
    correctIdx: 1,
    explanation: "Chúa Giêsu dạy Nước Thiên Chúa thuộc về những ai có tâm hồn đơn sơ, tin tưởng như trẻ nhỏ.",
    source: "Mc 10,14",
  },
  {
    lessonNumber: 1,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Khi các trẻ em đến với Chúa Giêsu, Ngài đã làm gì cho các em?",
    options: [
      "Ngài ôm các em vào lòng, đặt tay và chúc lành",
      "Ngài chỉ vẫy tay chào từ xa",
      "Ngài bảo các em tự đi chơi",
      "Ngài phát bài kiểm tra cho các em",
    ],
    correctIdx: 0,
    explanation: "Chúa Giêsu âu yếm ôm các em vào lòng, đặt tay trên các em và chúc lành.",
    source: "Mc 10,16",
  },
  {
    lessonNumber: 1,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Nơi nào trong giáo xứ giúp các em thiếu nhi gặp gỡ Chúa Giêsu và học biết Chúa?",
    options: [
      "Nhà thờ và lớp Giáo lý",
      "Siêu thị",
      "Rạp chiếu phim",
      "Sân vận động",
    ],
    correctIdx: 0,
    explanation: "Nhà thờ và lớp Giáo lý là nơi các em đến gặp gỡ Chúa Giêsu và học Lời Chúa.",
    source: "HT 1 - Gặp gỡ 1",
  },
  {
    lessonNumber: 1,
    type: "SINGLE_CHOICE",
    difficulty: "UNDERSTAND",
    stem: "Vì sao Chúa Giêsu vui mừng khi thấy các em thiếu nhi đến với Chúa?",
    options: [
      "Vì Chúa Giêsu rất yêu thương các em nhỏ",
      "Vì các em mang nhiều quà cho Chúa",
      "Vì các em chạy nhảy rất nhanh",
      "Vì các em hát to nhất",
    ],
    correctIdx: 0,
    explanation: "Chúa Giêsu hết lòng yêu thương thiếu nhi và muốn các em luôn ở bên Ngài.",
    source: "HT 1 - Gặp gỡ 1",
  },
  {
    lessonNumber: 1,
    type: "SINGLE_CHOICE",
    difficulty: "UNDERSTAND",
    stem: "Em thể hiện lòng yêu mến Chúa Giêsu mỗi ngày bằng việc nào sau đây?",
    options: [
      "Siêng năng cầu nguyện, đi lễ và vâng lời cha mẹ",
      "Chỉ chơi game suốt ngày",
      "Trốn học giáo lý",
      "Hay cãi nhau với bạn bè",
    ],
    correctIdx: 0,
    explanation: "Cầu nguyện, tham dự Thánh lễ và ngoan ngoãn là cách em đến với Chúa Giêsu mỗi ngày.",
    source: "HT 1 - Gặp gỡ 1",
  },
  {
    lessonNumber: 1,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Trước khi làm việc gì hoặc cầu nguyện, người Công giáo thường làm dấu gì?",
    options: [
      "Dấu Thánh Giá",
      "Dấu hỏi",
      "Dấu chấm than",
      "Dấu ngoặc đơn",
    ],
    correctIdx: 0,
    explanation: "Làm Dấu Thánh Giá giúp ta nhớ đến Thiên Chúa Ba Ngôi và Chúa Giêsu chịu đóng đinh.",
    source: "HT 1 - Gặp gỡ 1",
  },
  {
    lessonNumber: 1,
    type: "SHORT_ESSAY",
    difficulty: "UNDERSTAND",
    stem: "Em hãy kể 2 việc tốt em có thể làm ở nhà và ở nhà thờ để đến với Chúa Giêsu.",
    answerText: "Ở nhà: vâng lời cha mẹ, cầu nguyện sáng tối. Ở nhà thờ: đi lễ đúng giờ, giữ trật tự và chăm chú học giáo lý.",
    explanation: "Thiếu nhi đến với Chúa qua đời sống cầu nguyện, ngoan ngoãn và tham dự Thánh lễ.",
    source: "HT 1 - Gặp gỡ 1",
  },
  {
    lessonNumber: 1,
    type: "SHORT_ESSAY",
    difficulty: "REMEMBER",
    stem: "Chúa Giêsu đã nói câu gì khi các môn đệ ngăn cản trẻ em đến với Ngài?",
    answerText: "Hãy để trẻ em đến với Thầy, đừng ngăn cấm chúng, vì Nước Thiên Chúa là của những ai giống như chúng.",
    explanation: "Lời Chúa trong Tin Mừng thánh Mác-cô (Mc 10,14).",
    source: "Mc 10,14",
  },
  {
    lessonNumber: 1,
    type: "PASSAGE_SCRIPTURE",
    difficulty: "REMEMBER",
    stem: "Em hãy đọc thuộc lòng câu Dấu Thánh Giá.",
    answerText: "Nhân danh Cha, và Con, và Thánh Thần. Amen.",
    explanation: "Kinh Dấu Thánh Giá tuyên xưng mầu nhiệm Một Chúa Ba Ngôi.",
    source: "Kinh Dấu Thánh Giá",
  },

  // =========================================================================
  // HT 1 - Gặp gỡ 2: Chúa Giêsu tỏ cho con biết Chúa Cha (10 câu)
  // =========================================================================
  {
    lessonNumber: 2,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Chúa Giêsu đã giới thiệu Thiên Chúa là ai đối với Ngài và đối với chúng ta?",
    options: [
      "Là Chúa Cha yêu thương",
      "Là một vị vua xa lạ",
      "Là một thiên thần",
      "Là một người bạn cùng lớp",
    ],
    correctIdx: 0,
    explanation: "Chúa Giêsu mặc khải Thiên Chúa là Cha giàu lòng yêu thương.",
    source: "HT 1 - Gặp gỡ 2",
  },
  {
    lessonNumber: 2,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Khi các môn đệ xin Chúa Giêsu dạy cầu nguyện, Chúa đã dạy kinh nào?",
    options: [
      "Kinh Lạy Cha",
      "Kinh Kính Mừng",
      "Kinh Sáng Danh",
      "Kinh Tin Kính",
    ],
    correctIdx: 0,
    explanation: "Chúa Giêsu dạy các môn đệ gọi Thiên Chúa là 'Lạy Cha'.",
    source: "Mt 6,9-13; Lc 11,1-4",
  },
  {
    lessonNumber: 2,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Ai là Đấng duy nhất biết rõ Chúa Cha và tỏ Chúa Cha cho chúng ta biết?",
    options: [
      "Chúa Giêsu",
      "Ông Mô-sê",
      "Vua Đa-vít",
      "Ông Nô-ê",
    ],
    correctIdx: 0,
    explanation: "Chúa Giêsu là Con Một Thiên Chúa, Ngài tỏ cho ta biết Chúa Cha.",
    source: "Ga 1,18",
  },
  {
    lessonNumber: 2,
    type: "SINGLE_CHOICE",
    difficulty: "UNDERSTAND",
    stem: "Chúa Giêsu nói: 'Ai thấy Thầy là thấy...' ai?",
    options: [
      "Thấy Chúa Cha",
      "Thấy các thiên thần",
      "Thấy mặt trời",
      "Thấy biển cả",
    ],
    correctIdx: 0,
    explanation: "Chúa Giêsu và Chúa Cha là Một, nhìn thấy tình yêu của Chúa Giêsu là thấy Chúa Cha.",
    source: "Ga 14,9",
  },
  {
    lessonNumber: 2,
    type: "SINGLE_CHOICE",
    difficulty: "UNDERSTAND",
    stem: "Khi gọi Thiên Chúa là Cha, chúng ta nhận ra mình là gì của Chúa?",
    options: [
      "Là con cái yêu dấu của Chúa Cha",
      "Là người xa lạ",
      "Là người giúp việc",
      "Là khách qua đường",
    ],
    correctIdx: 0,
    explanation: "Nhờ Chúa Giêsu, chúng ta được làm con cái của Chúa Cha.",
    source: "1 Ga 3,1",
  },
  {
    lessonNumber: 2,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Tình thương của Chúa Cha dành cho con người như thế nào?",
    options: [
      "Yêu thương vô bờ bến và luôn chăm sóc chúng ta",
      "Chỉ yêu khi chúng ta không mắc lỗi",
      "Không quan tâm đến trẻ nhỏ",
      "Chỉ yêu một vài người lớn",
    ],
    correctIdx: 0,
    explanation: "Chúa Cha luôn yêu thương, gìn giữ và ban ơn lành cho mọi người con của Ngài.",
    source: "HT 1 - Gặp gỡ 2",
  },
  {
    lessonNumber: 2,
    type: "SINGLE_CHOICE",
    difficulty: "UNDERSTAND",
    stem: "Vì tất cả chúng ta đều có chung một Cha trên trời, nên chúng ta đối xử với nhau thế nào?",
    options: [
      "Yêu thương, giúp đỡ nhau như anh chị em một nhà",
      "Ghen tị và giành đồ chơi của nhau",
      "Không cần quan tâm đến bạn bè",
      "Chỉ chơi với người giàu",
    ],
    correctIdx: 0,
    explanation: "Cùng một Cha trên trời, mọi người là anh chị em phải biết yêu thương nhau.",
    source: "HT 1 - Gặp gỡ 2",
  },
  {
    lessonNumber: 2,
    type: "SHORT_ESSAY",
    difficulty: "UNDERSTAND",
    stem: "Nhờ Chúa Giêsu, em biết Chúa Cha yêu thương em như thế nào? Em sẽ làm gì để đáp lại tình thương của Chúa Cha?",
    answerText: "Chúa Cha luôn yêu thương, che chở và ban cho em sự sống, gia đình. Em đáp lại bằng cách cầu nguyện, ngoan ngoãn và yêu thương mọi người.",
    explanation: "Tình yêu của Chúa Cha được thể hiện qua mọi ơn lành hằng ngày.",
    source: "HT 1 - Gặp gỡ 2",
  },
  {
    lessonNumber: 2,
    type: "SHORT_ESSAY",
    difficulty: "REMEMBER",
    stem: "Khi cầu nguyện với Chúa Cha, Chúa Giêsu đã dạy chúng ta gọi Ngài bằng danh xưng thân thương nào?",
    answerText: "Chúa Giêsu dạy chúng ta gọi Thiên Chúa là 'Cha' (Lạy Cha chúng con ở trên trời).",
    explanation: "Chúa Giêsu dạy Kinh Lạy Cha để ta thưa chuyện thân tình với Chúa Cha.",
    source: "Mt 6,9",
  },
  {
    lessonNumber: 2,
    type: "PASSAGE_SCRIPTURE",
    difficulty: "REMEMBER",
    stem: "Em hãy đọc phần đầu Kinh Lạy Cha (từ 'Lạy Cha chúng con' đến 'cũng như ở trên trời').",
    answerText: "Lạy Cha chúng con ở trên trời, chúng con nguyện danh Cha cả sáng, nước Cha trị đến, ý Cha thể hiện dưới đất cũng như trên trời.",
    explanation: "Kinh Lạy Cha là kinh nguyện do chính Chúa Giêsu dạy.",
    source: "Mt 6,9-10",
  },

  // =========================================================================
  // HT 1 - Gặp gỡ 3: Chúa Cha dựng nên trời đất và biển khơi (10 câu)
  // =========================================================================
  {
    lessonNumber: 3,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Ai đã dựng nên bầu trời cao rộng, mặt đất bao la và biển khơi sâu thẳm?",
    options: [
      "Thiên Chúa Cha toàn năng",
      "Các nhà khoa học",
      "Các thợ xây dựng",
      "Các thủy thủ",
    ],
    correctIdx: 0,
    explanation: "Thiên Chúa là Đấng Tạo Hóa dựng nên trời, đất và biển khơi.",
    source: "St 1,1-10",
  },
  {
    lessonNumber: 3,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Thiên Chúa tạo dựng trời đất và biển khơi từ đâu?",
    options: [
      "Từ hư vô (không có gì mà làm nên)",
      "Từ đất sét có sẵn",
      "Từ gỗ và đá trên núi",
      "Từ nước mưa",
    ],
    correctIdx: 0,
    explanation: "Chỉ mình Thiên Chúa toàn năng mới có thể tạo dựng mọi sự từ hư vô.",
    source: "GLHTCG 296",
  },
  {
    lessonNumber: 3,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Sau mỗi công trình tạo dựng, Thiên Chúa thấy mọi vật Ngài làm ra thế nào?",
    options: [
      "Thật tốt đẹp",
      "Còn nhiều thiếu sót",
      "Chưa vừa ý",
      "Rất bình thường",
    ],
    correctIdx: 0,
    explanation: "Sách Sáng Thế lặp lại nhiều lần: 'Thiên Chúa thấy mọi sự Ngài làm ra đều tốt đẹp'.",
    source: "St 1,10.31",
  },
  {
    lessonNumber: 3,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Nước trong biển khơi, sông suối và mưa rơi xuống giúp ích gì cho sự sống?",
    options: [
      "Giúp cây cối, muôn vật và con người được sống",
      "Không có ích lợi gì",
      "Chỉ để làm ngập lụt",
      "Chỉ để cho đẹp",
    ],
    correctIdx: 0,
    explanation: "Chúa Cha ban nước để nuôi sống con người và vạn vật trên mặt đất.",
    source: "HT 1 - Gặp gỡ 3",
  },
  {
    lessonNumber: 3,
    type: "SINGLE_CHOICE",
    difficulty: "UNDERSTAND",
    stem: "Thiên Chúa dựng nên trời đất và biển khơi đẹp đẽ như thế là để làm gì?",
    options: [
      "Để tỏ vinh quang Chúa và ban cho con người sử dụng",
      "Để con người phá hủy",
      "Để bỏ hoang không ai ở",
      "Để thử thách con người",
    ],
    correctIdx: 0,
    explanation: "Chúa dựng nên vũ trụ tươi đẹp vì yêu thương con người.",
    source: "HT 1 - Gặp gỡ 3",
  },
  {
    lessonNumber: 3,
    type: "SINGLE_CHOICE",
    difficulty: "UNDERSTAND",
    stem: "Để biết ơn Chúa Cha đã dựng nên trời đất và biển khơi, em cần làm gì?",
    options: [
      "Giữ gìn vệ sinh môi trường, không xả rác bừa bãi",
      "Vứt rác xuống sông, biển",
      "Phá hoại cây xanh",
      "Lãng phí nước sạch",
    ],
    correctIdx: 0,
    explanation: "Bảo vệ thiên nhiên, giữ sạch môi trường là cách cảm ơn Chúa Cha.",
    source: "HT 1 - Gặp gỡ 3",
  },
  {
    lessonNumber: 3,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Trong Kinh Tin Kính, ngay câu đầu tiên ta tuyên xưng Thiên Chúa là Đấng nào?",
    options: [
      "Đấng tạo thành trời đất",
      "Đấng chỉ cai quản bầu trời",
      "Đấng chỉ ở trong nhà thờ",
      "Đấng ở rất xa con người",
    ],
    correctIdx: 0,
    explanation: "'Tôi tin kính Đức Chúa Trời là Cha phép tắc vô cùng dựng nên trời đất'.",
    source: "Kinh Tin Kính",
  },
  {
    lessonNumber: 3,
    type: "SHORT_ESSAY",
    difficulty: "UNDERSTAND",
    stem: "Em hãy nêu 2 việc làm cụ thể hằng ngày để giữ gìn trái đất và nguồn nước sạch Chúa Cha ban.",
    answerText: "Bỏ rác đúng nơi quy định, không xả rác xuống sông hồ; tiết kiệm nước khi rửa tay, tắm rửa và chăm sóc cây xanh.",
    explanation: "Biết ơn Chúa Cha qua việc bảo vệ công trình tạo dựng của Ngài.",
    source: "HT 1 - Gặp gỡ 3",
  },
  {
    lessonNumber: 3,
    type: "SHORT_ESSAY",
    difficulty: "REMEMBER",
    stem: "Chúa Cha đã tạo dựng trời đất và biển khơi bằng cách nào?",
    answerText: "Chúa Cha chỉ phán một lời quyền năng là trời đất, biển khơi và muôn vật liền hiện hữu từ hư vô.",
    explanation: "Quyền năng vô biên của Thiên Chúa Tạo Hóa.",
    source: "St 1,1-10",
  },
  {
    lessonNumber: 3,
    type: "PASSAGE_SCRIPTURE",
    difficulty: "REMEMBER",
    stem: "Em hãy đọc câu mở đầu Kinh Tin Kính (Tuyên xưng Thiên Chúa Cha dựng nên trời đất).",
    answerText: "Tôi tin kính Đức Chúa Trời là Cha phép tắc vô cùng dựng nên trời đất.",
    explanation: "Câu đầu Kinh Tin Kính các Tông Đồ.",
    source: "Kinh Tin Kính",
  },

  // =========================================================================
  // HT 1 - Gặp gỡ 4: Chúa Cha dựng nên mặt trời và mặt trăng (10 câu)
  // =========================================================================
  {
    lessonNumber: 4,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Chúa Cha dựng nên mặt trời để làm gì?",
    options: [
      "Chiếu sáng và sưởi ấm ban ngày",
      "Chiếu sáng vào ban đêm",
      "Làm cho trời tối lại",
      "Chỉ để ngắm lúc mưa",
    ],
    correctIdx: 0,
    explanation: "Mặt trời chiếu sáng ban ngày, đem lại ánh sáng và hơi ấm cho sự sống.",
    source: "St 1,16",
  },
  {
    lessonNumber: 4,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Vào ban đêm, Chúa Cha dựng nên những gì để chiếu sáng bầu trời?",
    options: [
      "Mặt trăng và các ngôi sao",
      "Mặt trời",
      "Cầu vồng",
      "Những đám mây đen",
    ],
    correctIdx: 0,
    explanation: "Chúa Cha dựng nên mặt trăng và muôn ngàn vì sao chiếu sáng ban đêm.",
    source: "St 1,16",
  },
  {
    lessonNumber: 4,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Nhờ có mặt trời, mặt trăng và các vì sao chuyển vận, con người phân biệt được điều gì?",
    options: [
      "Ngày và đêm, các mùa và năm tháng",
      "Màu xanh và màu đỏ",
      "Tiếng hát và tiếng nói",
      "Vị ngọt và vị mặn",
    ],
    correctIdx: 0,
    explanation: "Ánh sáng mặt trời và mặt trăng giúp phân chia ngày đêm, mùa màng và thời gian.",
    source: "St 1,14",
  },
  {
    lessonNumber: 4,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Trong sách Sáng Thế, Chúa Cha dựng nên mặt trời, mặt trăng và các ngôi sao vào ngày thứ mấy?",
    options: [
      "Ngày thứ tư",
      "Ngày thứ nhất",
      "Ngày thứ hai",
      "Ngày thứ sáu",
    ],
    correctIdx: 0,
    explanation: "Ngày thứ tư, Thiên Chúa dựng nên hai vầng sáng lớn là mặt trời, mặt trăng và các ngôi sao.",
    source: "St 1,14-19",
  },
  {
    lessonNumber: 4,
    type: "SINGLE_CHOICE",
    difficulty: "UNDERSTAND",
    stem: "Nếu không có ánh sáng và hơi ấm của mặt trời, trái đất sẽ ra sao?",
    options: [
      "Tối tăm, lạnh lẽo và cây cối, sinh vật không thể sống được",
      "Sẽ ấm áp hơn",
      "Cây cối vẫn xanh tốt bình thường",
      "Không có thay đổi gì",
    ],
    correctIdx: 0,
    explanation: "Mặt trời là nguồn sáng và nguồn nhiệt Chúa Cha ban để nuôi dưỡng sự sống.",
    source: "HT 1 - Gặp gỡ 4",
  },
  {
    lessonNumber: 4,
    type: "SINGLE_CHOICE",
    difficulty: "UNDERSTAND",
    stem: "Buổi sáng thức dậy thấy ánh nắng mặt trời, em nên làm gì trước tiên?",
    options: [
      "Làm Dấu Thánh Giá, dâng ngày mới và cám ơn Chúa Cha",
      "Nằm lười không chịu dậy",
      "Quên không chào hỏi cha mẹ",
      "Chạy đi chơi ngay không rửa mặt",
    ],
    correctIdx: 0,
    explanation: "Dâng ngày mới và tạ ơn Chúa Cha khi thức dậy là thói quen đạo đức tốt đẹp.",
    source: "HT 1 - Gặp gỡ 4",
  },
  {
    lessonNumber: 4,
    type: "SINGLE_CHOICE",
    difficulty: "UNDERSTAND",
    stem: "Buổi tối trước khi đi ngủ, nhìn lên trăng sao, em nhớ cầu nguyện với Chúa điều gì?",
    options: [
      "Cám ơn Chúa đã giữ gìn suốt ngày và xin Chúa che chở giấc ngủ",
      "Xin Chúa đừng cho trời sáng nữa",
      "Không cần cầu nguyện",
      "Chỉ nghĩ đến đồ chơi",
    ],
    correctIdx: 0,
    explanation: "Cầu nguyện buổi tối giúp em tạ ơn Chúa Cha và bình an đi ngủ.",
    source: "HT 1 - Gặp gỡ 4",
  },
  {
    lessonNumber: 4,
    type: "SHORT_ESSAY",
    difficulty: "UNDERSTAND",
    stem: "Mặt trời, mặt trăng và các vì sao giúp ích gì cho cuộc sống của em và mọi người?",
    answerText: "Mặt trời chiếu sáng và sưởi ấm ban ngày giúp cây cối lớn lên và mọi người làm việc; mặt trăng và các vì sao soi sáng ban đêm giúp phân biệt ngày đêm, thời gian.",
    explanation: "Chúa Cha sắp đặt trật tự vũ trụ thật khôn ngoan để phục vụ con người.",
    source: "HT 1 - Gặp gỡ 4",
  },
  {
    lessonNumber: 4,
    type: "SHORT_ESSAY",
    difficulty: "REMEMBER",
    stem: "Buổi sáng khi thức dậy và buổi tối trước khi đi ngủ, em nên đọc kinh hoặc cầu nguyện với Chúa như thế nào?",
    answerText: "Làm Dấu Thánh Giá, cám ơn Chúa đã cho ngủ ngon / giữ gìn suốt ngày, và xin Chúa chúc lành cho gia đình.",
    explanation: "Tập thói quen cầu nguyện sáng tối mỗi ngày.",
    source: "HT 1 - Gặp gỡ 4",
  },
  {
    lessonNumber: 4,
    type: "PASSAGE_SCRIPTURE",
    difficulty: "REMEMBER",
    stem: "Em hãy đọc thuộc lòng Kinh Sáng Danh.",
    answerText: "Sáng danh Đức Chúa Cha, và Đức Chúa Con, và Đức Chúa Thánh Thần. Như đã có trước vô cùng, và bây giờ, và hằng có, và đời đời chẳng cùng. Amen.",
    explanation: "Kinh Sáng Danh ca ngợi và tôn vinh Thiên Chúa Ba Ngôi.",
    source: "Kinh Sáng Danh",
  },

  // =========================================================================
  // HT 1 - Gặp gỡ 5: Chúa Cha dựng nên chim trời và cá biển (10 câu)
  // =========================================================================
  {
    lessonNumber: 5,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Theo sách Sáng Thế, Chúa Cha dựng nên các loài chim bay trên trời và cá bơi dưới biển vào ngày thứ mấy?",
    options: [
      "Ngày thứ năm",
      "Ngày thứ nhất",
      "Ngày thứ ba",
      "Ngày thứ bảy",
    ],
    correctIdx: 0,
    explanation: "Ngày thứ năm, Thiên Chúa dựng nên các loài cá dưới nước và các loài chim bay trên trời.",
    source: "St 1,20-23",
  },
  {
    lessonNumber: 5,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Sau khi tạo dựng chim trời và cá biển, Thiên Chúa đã làm gì cho chúng?",
    options: [
      "Ngài chúc phúc cho chúng sinh sôi nảy nở thật nhiều",
      "Ngài giấu chúng đi",
      "Ngài không cho chúng bay và bơi",
      "Ngài để chúng tự tìm chủ mới",
    ],
    correctIdx: 0,
    explanation: "Thiên Chúa chúc lành cho chim trời và cá biển sinh sôi nảy nở đầy mặt biển và mặt đất.",
    source: "St 1,22",
  },
  {
    lessonNumber: 5,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Loài vật nào Chúa Cha dựng nên để bay lượn trên bầu trời và hót ca vui vẻ?",
    options: [
      "Các loài chim trời",
      "Các loài cá biển",
      "Các loài sâu đất",
      "Các loài san hô",
    ],
    correctIdx: 0,
    explanation: "Chim trời bay lượn trên không trung làm cho thế giới thêm sinh động và tươi vui.",
    source: "HT 1 - Gặp gỡ 5",
  },
  {
    lessonNumber: 5,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Trong Tin Mừng, Chúa Giêsu nhắc đến chim trời không gieo không gặt nhưng vẫn được ai nuôi sống?",
    options: [
      "Được Chúa Cha trên trời nuôi sống",
      "Được người thợ săn nuôi",
      "Không ai nuôi",
      "Tự làm ra thức ăn",
    ],
    correctIdx: 0,
    explanation: "Chúa Cha trên trời nuôi sống chim trời, và Ngài còn yêu thương chăm sóc con người hơn thế nữa.",
    source: "Mt 6,26",
  },
  {
    lessonNumber: 5,
    type: "SINGLE_CHOICE",
    difficulty: "UNDERSTAND",
    stem: "Qua hình ảnh Chúa Cha nuôi sống chim trời và cá biển, Chúa Giêsu muốn dạy chúng ta điều gì?",
    options: [
      "Hãy tin tưởng vào Chúa Cha vì Chúa luôn yêu thương chăm sóc ta hơn chim trời",
      "Không cần đi học",
      "Không cần làm việc gì cả",
      "Chỉ cần nuôi thật nhiều chim",
    ],
    correctIdx: 0,
    explanation: "Chúa Giêsu dạy chúng ta tin tưởng phó thác vào tình yêu quan phòng của Chúa Cha.",
    source: "Mt 6,26",
  },
  {
    lessonNumber: 5,
    type: "SINGLE_CHOICE",
    difficulty: "UNDERSTAND",
    stem: "Đối với các loài vật Chúa Cha tạo dựng, em cần có thái độ nào?",
    options: [
      "Yêu quý, chăm sóc và không hành hạ các loài vật",
      "Bắn chim, phá tổ chim",
      "Đánh đập thú nuôi",
      "Đổ chất độc xuống ao cá",
    ],
    correctIdx: 0,
    explanation: "Yêu quý và bảo vệ các loài vật là tôn trọng công trình tạo dựng tốt đẹp của Chúa Cha.",
    source: "HT 1 - Gặp gỡ 5",
  },
  {
    lessonNumber: 5,
    type: "SINGLE_CHOICE",
    difficulty: "REMEMBER",
    stem: "Các loài cá và sinh vật biển do Chúa Cha dựng nên mang lại lợi ích gì cho con người?",
    options: [
      "Làm thực phẩm bổ dưỡng và giữ cân bằng sự sống dưới biển",
      "Không có lợi ích gì",
      "Làm nước biển bị bẩn",
      "Chỉ làm vật cản tàu thuyền",
    ],
    correctIdx: 0,
    explanation: "Chúa Cha ban các loài cá biển làm nguồn thực phẩm và làm đẹp đại dương cho con người.",
    source: "HT 1 - Gặp gỡ 5",
  },
  {
    lessonNumber: 5,
    type: "SHORT_ESSAY",
    difficulty: "UNDERSTAND",
    stem: "Khi thấy chim trời bay lượn và cá bơi dưới nước, em học được điều gì về tình yêu của Chúa Cha?",
    answerText: "Chúa Cha tạo dựng muôn loài thật phong phú, tươi đẹp và luôn nuôi sống chúng. Chúa Cha càng yêu thương và chăm sóc chúng em hơn nữa.",
    explanation: "Liên hệ bài Tin Mừng Mt 6,26 về sự quan phòng của Chúa Cha.",
    source: "Mt 6,26",
  },
  {
    lessonNumber: 5,
    type: "SHORT_ESSAY",
    difficulty: "UNDERSTAND",
    stem: "Em có thể làm gì để bảo vệ chim trời, cá biển và các con vật xung quanh em?",
    answerText: "Không phá tổ chim, không xả rác xuống sông biển để cá được sống sạch sẽ, và biết yêu thương chăm sóc vật nuôi trong nhà.",
    explanation: "Giáo dục thiếu nhi ý thức bảo vệ thiên nhiên và sinh vật Chúa tạo dựng.",
    source: "HT 1 - Gặp gỡ 5",
  },
  {
    lessonNumber: 5,
    type: "PASSAGE_SCRIPTURE",
    difficulty: "REMEMBER",
    stem: "Em hãy đọc câu Lời Chúa dạy về sự chăm sóc của Chúa Cha: 'Hãy xem chim trời...'",
    answerText: "Hãy xem chim trời: chúng không gieo, không gặt, không thu tích vào kho; thế mà Cha anh em trên trời vẫn nuôi chúng. Anh em lại chẳng quý giá hơn chúng sao?",
    explanation: "Lời Chúa Giêsu trong Tin Mừng thánh Mát-thêu.",
    source: "Mt 6,26",
  },
];

async function main() {
  console.log("=== BẮT ĐẦU THÊM 50 CÂU HỎI ĐÃ PHÊ DUYỆT (HT 1 - GẶP GỠ 1 ĐẾN 5) ===");
  const store = new GoogleSheetsStore();

  const [classes, lessons, existingQuestions, users] = await Promise.all([
    store.getAll("Classes"),
    store.getAll("Lessons"),
    store.getAll("Questions"),
    store.getAll("Users"),
  ]);

  const cls = classes.find(
    (c) => c.node_type === "CLASS" && c.code === "CHIEN_CON_1"
  );
  if (!cls) {
    throw new Error("Không tìm thấy lớp Chiên Con 1 (CHIEN_CON_1) trong Google Sheets.");
  }

  const lessonByNum = new Map<number, RowObject>();
  for (const l of lessons) {
    if (l.class_id === cls.id && l.subject_id === "sub_giao_ly") {
      lessonByNum.set(Number(l.lesson_number), l);
    }
  }

  for (const n of [1, 2, 3, 4, 5]) {
    if (!lessonByNum.has(n)) {
      throw new Error(`Thiếu bài HT 1 - Gặp gỡ ${n} cho lớp ${cls.name}.`);
    }
  }

  const actorId = users[0]?.id ?? "usr_seed_admin";
  const existingHashes = new Set(
    existingQuestions.map((q) => q.content_hash).filter(Boolean)
  );
  let seq = existingQuestions.length;
  const ts = nowIso();

  const questionRows: RowObject[] = [];
  const versionRows: RowObject[] = [];
  const optionRows: RowObject[] = [];
  const questionLessonRows: RowObject[] = [];

  let skipped = 0;

  for (const spec of QUESTIONS_DATA) {
    const lesson = lessonByNum.get(spec.lessonNumber)!;
    const subjectId = "sub_giao_ly";
    const hash = computeQuestionHash(spec.stem, subjectId, cls.id);

    if (existingHashes.has(hash)) {
      skipped++;
      continue;
    }
    existingHashes.add(hash);

    seq++;
    const questionId = createId("qst");
    const versionId = createId("qvr");
    const code = `NHCH-${cls.code.toUpperCase()}-${String(seq).padStart(4, "0")}`;

    const keys = ["A", "B", "C", "D"] as const;
    const answerText =
      spec.type === "SINGLE_CHOICE"
        ? keys[spec.correctIdx ?? 0]
        : (spec.answerText ?? "");

    questionRows.push({
      id: questionId,
      code,
      class_id: cls.id,
      subject_id: subjectId,
      lesson_id: lesson.id,
      topic_id: "",
      content_group: "DOCTRINE",
      question_type: spec.type,
      difficulty_level: spec.difficulty,
      status: "APPROVED",
      current_version_id: versionId,
      approved_version_id: versionId,
      content_hash: hash,
      usage_count: "0",
      last_used_at: "",
      created_at: ts,
      updated_at: ts,
      created_by: actorId,
      updated_by: actorId,
    });

    versionRows.push({
      id: versionId,
      question_id: questionId,
      version_number: "1",
      stem_html: spec.stem,
      passage_text: "",
      scripture_citation: spec.source,
      answer_key_json: JSON.stringify({ text: answerText }),
      explanation_html: spec.explanation,
      rubric_json: JSON.stringify({ text: "" }),
      suggested_points: spec.type === "PASSAGE_SCRIPTURE" ? "2" : spec.type === "SHORT_ESSAY" ? "1" : "0.5",
      source_reference: spec.source,
      notes: `Bộ 50 câu HT 1 - Gặp gỡ ${spec.lessonNumber} (đã duyệt sẵn)`,
      attachment_ids_json: "[]",
      version_status: "APPROVED",
      created_at: ts,
      created_by: actorId,
    });

    if (spec.type === "SINGLE_CHOICE" && spec.options) {
      spec.options.forEach((optText, idx) => {
        optionRows.push({
          id: createId("opt"),
          question_version_id: versionId,
          option_key: keys[idx],
          content_html: optText,
          match_target_text: "",
          is_correct: idx === spec.correctIdx ? "true" : "false",
          sort_order: String(idx + 1),
          attachment_id: "",
          created_at: ts,
        });
      });
    }

    questionLessonRows.push({
      id: createId("qls"),
      question_id: questionId,
      lesson_id: lesson.id,
      class_id: cls.id,
      created_at: ts,
      created_by: actorId,
    });
  }

  if (questionRows.length === 0) {
    console.log(`Tất cả câu hỏi đã tồn tại sẵn (bỏ qua ${skipped} câu trùng).`);
    return;
  }

  console.log(
    `Đang ghi ${questionRows.length} câu hỏi (${optionRows.length} phương án) vào Google Sheets bằng batch insertMany...`
  );
  await store.insertMany("QuestionVersions", versionRows);
  if (optionRows.length > 0) {
    await store.insertMany("QuestionOptions", optionRows);
  }
  await store.insertMany("Questions", questionRows);
  await store.insertMany("QuestionLessons", questionLessonRows);

  console.log(
    `=== HOÀN TẤT: Đã thêm ${questionRows.length} câu hỏi ĐÃ PHÊ DUYỆT (35 Trắc nghiệm, 10 Tự luận, 5 Câu Kinh) cho HT 1 Gặp gỡ 1–5 (bỏ qua ${skipped} câu trùng) ===`
  );
}

main().catch((err) => {
  console.error("Lỗi seed 50 câu hỏi HT 1:", err);
  process.exit(1);
});

