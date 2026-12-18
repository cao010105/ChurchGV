/**
 * Seeds 50 authentic APPROVED questions (10 per lesson x 5 lessons) for Lớp Chiên Con 1
 * directly into Google Sheets using batch insertMany (<= 6 write requests total).
 * Usage: npx tsx scripts/seed-50-approved-questions.ts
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

interface SeedQuestionSpec {
  topicCode: string;
  difficulty: "REMEMBER" | "UNDERSTAND";
  stem: string;
  options: [string, string, string, string];
  correctIdx: 0 | 1 | 2 | 3;
  explanation: string;
  source: string;
}

const QUESTIONS_DATA: SeedQuestionSpec[] = [
  // =========================================================================
  // BÀI 1 (GIÁO LÝ): THIÊN CHÚA TẠO DỰNG MUÔN LOÀI (CD_GL_01) - 10 câu
  // =========================================================================
  {
    topicCode: "CD_GL_01",
    difficulty: "REMEMBER",
    stem: "Ai là Đấng đã tạo dựng trời đất và muôn vật hữu hình cũng như vô hình?",
    options: ["Thiên Chúa", "Các thiên thần", "Con người", "Mặt trời và các vì sao"],
    correctIdx: 0,
    explanation: "Thiên Chúa là Đấng toàn năng đã dựng nên trời đất và muôn loài từ hư vô.",
    source: "St 1,1; GLHTCG 290",
  },
  {
    topicCode: "CD_GL_01",
    difficulty: "REMEMBER",
    stem: "Theo sách Sáng Thế, Thiên Chúa tạo dựng muôn loài bằng cách nào?",
    options: [
      "Bằng lời phán quyền năng của Ngài",
      "Bằng cách mượn vật liệu sẵn có",
      "Nhờ các thiên thần làm giúp",
      "Trải qua sự tình cờ",
    ],
    correctIdx: 0,
    explanation: "Thiên Chúa chỉ phán một lời là mọi sự liền có.",
    source: "St 1,3; Tv 33,9",
  },
  {
    topicCode: "CD_GL_01",
    difficulty: "REMEMBER",
    stem: "Trong trình thuật Sáng Thế, Thiên Chúa dựng nên muôn vật trong mấy ngày?",
    options: ["5 ngày", "6 ngày", "7 ngày", "10 ngày"],
    correctIdx: 1,
    explanation: "Thiên Chúa tạo dựng trong 6 ngày và ngày thứ 7 Ngài nghỉ ngơi, chúc phúc cho ngày ấy.",
    source: "St 1,31 - 2,2",
  },
  {
    topicCode: "CD_GL_01",
    difficulty: "REMEMBER",
    stem: "Ngày thứ nhất, Thiên Chúa đã dựng nên điều gì?",
    options: ["Ánh sáng", "Cây cỏ", "Các loài cá", "Con người"],
    correctIdx: 0,
    explanation: "Thiên Chúa phán: 'Phải có ánh sáng', liền có ánh sáng.",
    source: "St 1,3-5",
  },
  {
    topicCode: "CD_GL_01",
    difficulty: "REMEMBER",
    stem: "Thiên Chúa dựng nên con người giống hình ảnh ai?",
    options: [
      "Giống hình ảnh Thiên Chúa",
      "Giống các loài chim trời",
      "Giống cây cối thiên nhiên",
      "Giống các tinh tú",
    ],
    correctIdx: 0,
    explanation: "Thiên Chúa sáng tạo con người theo hình ảnh mình, có lý trí và ý chí tự do.",
    source: "St 1,27; GLHTCG 355",
  },
  {
    topicCode: "CD_GL_01",
    difficulty: "REMEMBER",
    stem: "Hai tổ tông đầu tiên của loài người tên là gì?",
    options: [
      "A-đam và E-và",
      "Áp-ra-ham và Sa-ra",
      "I-xa-ác và Rê-bê-ca",
      "Giu-se và Ma-ri-a",
    ],
    correctIdx: 0,
    explanation: "Ông A-đam và bà E-và là nguyên tổ đầu tiên của nhân loại.",
    source: "St 2,7-23",
  },
  {
    topicCode: "CD_GL_01",
    difficulty: "UNDERSTAND",
    stem: "Vì sao Thiên Chúa lại tạo dựng trời đất và muôn loài?",
    options: [
      "Vì tình yêu thương và để biểu lộ vinh quang Ngài",
      "Vì Thiên Chúa cảm thấy cô đơn",
      "Vì Ngài cần con người phục vụ",
      "Vì bị ép buộc",
    ],
    correctIdx: 0,
    explanation: "Thiên Chúa tạo dựng muôn loài hoàn toàn do tình yêu thương nhưng không.",
    source: "GLHTCG 293",
  },
  {
    topicCode: "CD_GL_01",
    difficulty: "UNDERSTAND",
    stem: "Con người cao quý hơn mọi loài thụ tạo khác trên mặt đất vì có điều gì?",
    options: [
      "Có linh hồn thiêng liêng, biết nhận biết và yêu mến Chúa",
      "Có sức mạnh thể chất lớn nhất",
      "Sống lâu hơn mọi cây cổ thụ",
      "Biết bay trên bầu trời",
    ],
    correctIdx: 0,
    explanation: "Con người có linh hồn bất tử, có trí khôn và tự do để yêu mến Thiên Chúa.",
    source: "GLHTCG 356",
  },
  {
    topicCode: "CD_GL_01",
    difficulty: "UNDERSTAND",
    stem: "Sau khi tạo dựng xong mọi loài, Thiên Chúa thấy mọi sự thế nào?",
    options: [
      "Thấy mọi sự Ngài làm ra đều rất tốt đẹp",
      "Thấy còn nhiều thiếu sót",
      "Thấy chưa hài lòng",
      "Không để ý đến nữa",
    ],
    correctIdx: 0,
    explanation: "Thiên Chúa thấy mọi sự Người đã làm ra quả là rất tốt đẹp.",
    source: "St 1,31",
  },
  {
    topicCode: "CD_GL_01",
    difficulty: "UNDERSTAND",
    stem: "Là con cái Chúa, em cần có thái độ nào đối với thiên nhiên Chúa dựng nên?",
    options: [
      "Yêu quý, giữ gìn và bảo vệ môi trường xanh sạch",
      "Tự do xả rác bừa bãi",
      "Phá hoại cây cối hoa lá",
      "Không cần quan tâm đến thiên nhiên",
    ],
    correctIdx: 0,
    explanation: "Thiên Chúa trao cho con người sứ mạng chăm sóc và bảo vệ công trình tạo dựng.",
    source: "St 2,15; GLHTCG 373",
  },

  // =========================================================================
  // BÀI 2 (GIÁO LÝ): MẦU NHIỆM MỘT CHÚA BA NGÔI (CD_GL_02) - 10 câu
  // =========================================================================
  {
    topicCode: "CD_GL_02",
    difficulty: "REMEMBER",
    stem: "Có mấy Thiên Chúa?",
    options: [
      "Chỉ có một Thiên Chúa duy nhất",
      "Có ba Thiên Chúa khác nhau",
      "Có hai Thiên Chúa",
      "Có rất nhiều Thiên Chúa",
    ],
    correctIdx: 0,
    explanation: "Đạo Công giáo tuyên xưng chỉ có một Thiên Chúa duy nhất.",
    source: "GLHTCG 200",
  },
  {
    topicCode: "CD_GL_02",
    difficulty: "REMEMBER",
    stem: "Một Thiên Chúa có mấy Ngôi vị?",
    options: ["Có 3 Ngôi", "Có 2 Ngôi", "Có 1 Ngôi", "Có 4 Ngôi"],
    correctIdx: 0,
    explanation: "Một Thiên Chúa nhưng có Ba Ngôi: Chúa Cha, Chúa Con và Chúa Thánh Thần.",
    source: "Mt 28,19; GLHTCG 253",
  },
  {
    topicCode: "CD_GL_02",
    difficulty: "REMEMBER",
    stem: "Ba Ngôi Thiên Chúa gồm những Ngôi nào?",
    options: [
      "Chúa Cha, Chúa Con và Chúa Thánh Thần",
      "Chúa Giêsu, Đức Mẹ và Thánh Giuse",
      "Chúa Cha, Thiên thần và Con người",
      "Chúa Con, Các Thánh và Giáo Hội",
    ],
    correctIdx: 0,
    explanation: "Ngôi Thứ Nhất là Chúa Cha, Ngôi Thứ Hai là Chúa Con, Ngôi Thứ Ba là Chúa Thánh Thần.",
    source: "GLHTCG 232",
  },
  {
    topicCode: "CD_GL_02",
    difficulty: "REMEMBER",
    stem: "Ngôi Thứ Hai trong Ba Ngôi Thiên Chúa là ai?",
    options: [
      "Chúa Con (Chúa Giêsu Kitô)",
      "Chúa Cha",
      "Chúa Thánh Thần",
      "Thánh Phêrô",
    ],
    correctIdx: 0,
    explanation: "Chúa Giêsu Kitô là Ngôi Hai Thiên Chúa làm người để cứu chuộc nhân loại.",
    source: "GLHTCG 422",
  },
  {
    topicCode: "CD_GL_02",
    difficulty: "REMEMBER",
    stem: "Ngôi Thứ Ba trong Ba Ngôi Thiên Chúa là ai?",
    options: ["Chúa Thánh Thần", "Chúa Cha", "Chúa Con", "Tổng lãnh thiên thần Gabriel"],
    correctIdx: 0,
    explanation: "Chúa Thánh Thần là Ngôi Thứ Ba, Đấng thánh hóa và hướng dẫn Hội Thánh.",
    source: "GLHTCG 685",
  },
  {
    topicCode: "CD_GL_02",
    difficulty: "REMEMBER",
    stem: "Mỗi khi làm Dấu Thánh Giá, chúng ta đọc lời tuyên xưng nào?",
    options: [
      "Nhân danh Cha và Con và Thánh Thần. Amen.",
      "Lạy Cha chúng con ở trên trời.",
      "Kính mừng Maria đầy ơn phúc.",
      "Sáng danh Đức Chúa Trời.",
    ],
    correctIdx: 0,
    explanation: "Dấu Thánh Giá nhắc nhớ và tuyên xưng mầu nhiệm Một Chúa Ba Ngôi.",
    source: "GLHTCG 2157",
  },
  {
    topicCode: "CD_GL_02",
    difficulty: "UNDERSTAND",
    stem: "Trong Ba Ngôi Thiên Chúa, Ngôi nào lớn hơn hay quyền năng hơn?",
    options: [
      "Ba Ngôi hoàn toàn bằng nhau về quyền năng và vinh quang",
      "Chúa Cha lớn hơn Chúa Con",
      "Chúa Con lớn hơn Chúa Thánh Thần",
      "Chúa Thánh Thần nhỏ nhất",
    ],
    correctIdx: 0,
    explanation: "Ba Ngôi tuy phân biệt nhưng có cùng một bản tính Thiên Chúa, hoàn toàn bằng nhau.",
    source: "GLHTCG 254-255",
  },
  {
    topicCode: "CD_GL_02",
    difficulty: "UNDERSTAND",
    stem: "Khi Chúa Giêsu chịu phép rửa tại sông Gio-đan, Ba Ngôi đã tỏ mình ra thế nào?",
    options: [
      "Tiếng Chúa Cha từ trời, Chúa Giêsu đứng dưới nước, Chúa Thánh Thần ngự xuống như chim bồ câu",
      "Chỉ có các môn đệ nói chuyện",
      "Chỉ có ánh chớp trên bầu trời",
      "Không có dấu lạ nào xảy ra",
    ],
    correctIdx: 0,
    explanation: "Biến cố Chúa Giêsu chịu phép rửa mạc khải rõ ràng Ba Ngôi Thiên Chúa.",
    source: "Mt 3,16-17",
  },
  {
    topicCode: "CD_GL_02",
    difficulty: "UNDERSTAND",
    stem: "Kinh nào trong đạo Công giáo dùng để tôn vinh Ba Ngôi Thiên Chúa?",
    options: ["Kinh Sáng Danh", "Kinh Ăn Năn Tội", "Kinh Cáo Mình", "Kinh Truyền Tin"],
    correctIdx: 0,
    explanation: "Kinh Sáng Danh chúc tụng vinh quang Đức Chúa Cha, Đức Chúa Con và Đức Chúa Thánh Thần.",
    source: "GLHTCG 2639",
  },
  {
    topicCode: "CD_GL_02",
    difficulty: "UNDERSTAND",
    stem: "Sống mầu nhiệm Một Chúa Ba Ngôi trong gia đình nghĩa là em cần làm gì?",
    options: [
      "Yêu thương, hiệp nhất và biết chia sẻ với cha mẹ, anh chị em",
      "Luôn tranh giành đồ chơi với em nhỏ",
      "Chỉ nghĩ đến bản thân mình",
      "Không lắng nghe lời người lớn",
    ],
    correctIdx: 0,
    explanation: "Ba Ngôi là gia đình yêu thương hiệp nhất, mẫu gương cho mọi gia đình Kitô hữu.",
    source: "GLHTCG 2205",
  },

  // =========================================================================
  // BÀI 3 (GIÁO LÝ): BẢY BÍ TÍCH TRONG HỘI THÁNH (CD_GL_03) - 10 câu
  // =========================================================================
  {
    topicCode: "CD_GL_03",
    difficulty: "REMEMBER",
    stem: "Hội Thánh Công giáo có tất cả bao nhiêu Bí tích?",
    options: ["5 Bí tích", "7 Bí tích", "9 Bí tích", "12 Bí tích"],
    correctIdx: 1,
    explanation: "Chúa Giêsu đã thiết lập 7 Bí tích và trao lại cho Hội Thánh cử hành.",
    source: "GLHTCG 1113",
  },
  {
    topicCode: "CD_GL_03",
    difficulty: "REMEMBER",
    stem: "Ai là Đấng đã thiết lập 7 Bí tích?",
    options: [
      "Chúa Giêsu Kitô",
      "Các Tông đồ tự nghĩ ra",
      "Vua Đa-vít",
      "Ông Mô-sê",
    ],
    correctIdx: 0,
    explanation: "Cả 7 Bí tích trong Tân Ước đều do chính Chúa Giêsu thiết lập.",
    source: "GLHTCG 1114",
  },
  {
    topicCode: "CD_GL_03",
    difficulty: "REMEMBER",
    stem: "Bí tích nào là cửa ngõ đưa ta vào Hội Thánh và làm con Thiên Chúa?",
    options: [
      "Bí tích Rửa Tội",
      "Bí tích Hôn Phối",
      "Bí tích Truyền Chức Thánh",
      "Bí tích Xức Dầu Bệnh Nhân",
    ],
    correctIdx: 0,
    explanation: "Bí tích Rửa Tội xóa tội tổ tông, tái sinh ta làm con Thiên Chúa và gia nhập Hội Thánh.",
    source: "GLHTCG 1213",
  },
  {
    topicCode: "CD_GL_03",
    difficulty: "REMEMBER",
    stem: "Ba Bí tích Khai Tâm Kitô giáo gồm những Bí tích nào?",
    options: [
      "Rửa Tội, Thêm Sức và Thánh Thể",
      "Giải Tội, Xức Dầu và Hôn Phối",
      "Rửa Tội, Hôn Phối và Truyền Chức",
      "Thêm Sức, Giải Tội và Xức Dầu",
    ],
    correctIdx: 0,
    explanation: "Rửa Tội, Thêm Sức và Thánh Thể là 3 Bí tích khai tâm nền tảng của người Kitô hữu.",
    source: "GLHTCG 1212",
  },
  {
    topicCode: "CD_GL_03",
    difficulty: "REMEMBER",
    stem: "Bí tích nào ban chính Mình và Máu Chúa Giêsu làm lương thực nuôi sống linh hồn?",
    options: [
      "Bí tích Thánh Thể",
      "Bí tích Rửa Tội",
      "Bí tích Giải Tội",
      "Bí tích Thêm Sức",
    ],
    correctIdx: 0,
    explanation: "Trong Bí tích Thánh Thể, Chúa Giêsu hiện diện thật sự dưới hình bánh và rượu.",
    source: "Ga 6,51; GLHTCG 1322",
  },
  {
    topicCode: "CD_GL_03",
    difficulty: "REMEMBER",
    stem: "Bí tích nào tha thứ các tội chúng ta đã phạm sau khi lãnh nhận Bí tích Rửa Tội?",
    options: [
      "Bí tích Hòa Giải (Giải Tội)",
      "Bí tích Thêm Sức",
      "Bí tích Hôn Phối",
      "Bí tích Truyền Chức Thánh",
    ],
    correctIdx: 0,
    explanation: "Bí tích Hòa Giải ban ơn tha thứ của Thiên Chúa và giao hòa ta với Hội Thánh.",
    source: "GLHTCG 1422",
  },
  {
    topicCode: "CD_GL_03",
    difficulty: "REMEMBER",
    stem: "Hai Bí tích chữa lành gồm những Bí tích nào?",
    options: [
      "Hòa Giải và Xức Dầu Bệnh Nhân",
      "Rửa Tội và Thêm Sức",
      "Hôn Phối và Truyền Chức Thánh",
      "Thánh Thể và Rửa Tội",
    ],
    correctIdx: 0,
    explanation: "Bí tích Hòa Giải và Xức Dầu Bệnh Nhân chữa lành tâm hồn và nâng đỡ bệnh nhân.",
    source: "GLHTCG 1421",
  },
  {
    topicCode: "CD_GL_03",
    difficulty: "UNDERSTAND",
    stem: "Bí tích Thêm Sức mang lại ơn ích đặc biệt nào cho người tín hữu?",
    options: [
      "Ban tràn đầy Chúa Thánh Thần để mạnh mẽ làm chứng cho Chúa",
      "Thay thế hoàn toàn Bí tích Rửa Tội",
      "Chỉ dành cho các linh mục",
      "Không liên quan đến đời sống đức tin",
    ],
    correctIdx: 0,
    explanation: "Bí tích Thêm Sức kiện toàn ơn Rửa Tội và ban sức mạnh Chúa Thánh Thần.",
    source: "GLHTCG 1285",
  },
  {
    topicCode: "CD_GL_03",
    difficulty: "UNDERSTAND",
    stem: "Hai Bí tích phục vụ sự hiệp thông và sứ vụ gồm những Bí tích nào?",
    options: [
      "Truyền Chức Thánh và Hôn Phối",
      "Rửa Tội và Thánh Thể",
      "Giải Tội và Thêm Sức",
      "Xức Dầu và Thánh Thể",
    ],
    correctIdx: 0,
    explanation: "Truyền Chức Thánh và Hôn Phối hướng đến việc phục vụ cộng đoàn và gia đình.",
    source: "GLHTCG 1534",
  },
  {
    topicCode: "CD_GL_03",
    difficulty: "UNDERSTAND",
    stem: "Khi tham dự Thánh lễ và rước Mình Thánh Chúa, em cần chuẩn bị tâm hồn thế nào?",
    options: [
      "Sạch tội trọng, giữ chay Thánh Thể và lòng sốt sắng cung kính",
      "Vừa ăn kẹo vừa đi rước lễ",
      "Nói chuyện riêng trong suốt Thánh lễ",
      "Không cần chú ý đến bàn thờ",
    ],
    correctIdx: 0,
    explanation: "Cần tâm hồn trong sạch, giữ chay theo luật Hội Thánh và thái độ trang nghiêm.",
    source: "GLHTCG 1385-1387",
  },

  // =========================================================================
  // BÀI 4 (KINH THÁNH): TIN MỪNG THEO THÁNH MATTHÊU (CD_KT_01) - 10 câu
  // =========================================================================
  {
    topicCode: "CD_KT_01",
    difficulty: "REMEMBER",
    stem: "Trong Tân Ước có tất cả bao nhiêu sách Tin Mừng?",
    options: ["2 sách", "4 sách", "7 sách", "12 sách"],
    correctIdx: 1,
    explanation: "Tân Ước có 4 sách Tin Mừng: Matthêu, Máccô, Luca và Gioan.",
    source: "GLHTCG 125",
  },
  {
    topicCode: "CD_KT_01",
    difficulty: "REMEMBER",
    stem: "Trước khi đi theo Chúa Giêsu, Thánh Matthêu làm nghề gì?",
    options: ["Người thu thuế", "Thợ mộc", "Người đánh cá", "Thầy thuốc"],
    correctIdx: 0,
    explanation: "Chúa Giêsu gọi Matthêu khi ông đang ngồi tại trạm thu thuế.",
    source: "Mt 9,9",
  },
  {
    topicCode: "CD_KT_01",
    difficulty: "REMEMBER",
    stem: "Trong Tin Mừng Matthêu, Chúa Giêsu sinh ra tại thành nào?",
    options: ["Bê-lem", "Giê-ru-sa-lem", "Ca-phác-na-um", "Giê-ri-cô"],
    correctIdx: 0,
    explanation: "Chúa Giêsu giáng sinh tại Bê-lem miền Giu-đê thời vua Hê-rô-đê.",
    source: "Mt 2,1",
  },
  {
    topicCode: "CD_KT_01",
    difficulty: "REMEMBER",
    stem: "Các nhà chiêm tinh từ phương Đông đã dâng những lễ vật nào cho Hài Nhi Giêsu?",
    options: [
      "Vàng, nhũ hương và mộc dược",
      "Bánh mì, cá và rượu nho",
      "Vải lụa, bạc và đồng",
      "Hoa huệ và dầu ô-liu",
    ],
    correctIdx: 0,
    explanation: "Các nhà chiêm tinh mở bảo tráp dâng tiến Chúa Hài Nhi vàng, nhũ hương và mộc dược.",
    source: "Mt 2,11",
  },
  {
    topicCode: "CD_KT_01",
    difficulty: "REMEMBER",
    stem: "Bài giảng nổi tiếng của Chúa Giêsu trong Tin Mừng Matthêu chương 5 đến 7 gọi là gì?",
    options: [
      "Bài giảng trên núi",
      "Bài giảng bên bờ biển",
      "Bài giảng trong đền thờ",
      "Bài giảng tại Bê-ta-ni-a",
    ],
    correctIdx: 0,
    explanation: "Bài giảng trên núi mở đầu bằng Tám Mối Phúc Thật.",
    source: "Mt 5,1-12",
  },
  {
    topicCode: "CD_KT_01",
    difficulty: "REMEMBER",
    stem: "Trong Bài giảng trên núi, Chúa Giêsu công bố bao nhiêu Mối Phúc Thật?",
    options: ["5 Mối Phúc", "8 Mối Phúc", "10 Mối Phúc", "12 Mối Phúc"],
    correctIdx: 1,
    explanation: "Tin Mừng Matthêu ghi lại 8 Mối Phúc Thật dẫn con người đến hạnh phúc Nước Trời.",
    source: "Mt 5,3-10",
  },
  {
    topicCode: "CD_KT_01",
    difficulty: "REMEMBER",
    stem: "Trong Tin Mừng Matthêu chương 6, Chúa Giêsu đã dạy các môn đệ kinh nào?",
    options: ["Kinh Lạy Cha", "Kinh Kính Mừng", "Kinh Tin Kính", "Kinh Lạy Nữ Vương"],
    correctIdx: 0,
    explanation: "Chúa Giêsu trực tiếp dạy các môn đệ cầu nguyện bằng Kinh Lạy Cha.",
    source: "Mt 6,9-13",
  },
  {
    topicCode: "CD_KT_01",
    difficulty: "UNDERSTAND",
    stem: "Khi gọi các môn đệ là 'muối cho đời' và 'ánh sáng cho trần gian', Chúa Giêsu muốn dạy điều gì?",
    options: [
      "Sống tốt lành để mang yêu thương và niềm vui của Chúa đến cho mọi người",
      "Chỉ giữ đức tin cho riêng mình và giấu kín",
      "Tìm kiếm sự khen ngợi của người khác",
      "Tránh xa không giúp đỡ ai",
    ],
    correctIdx: 0,
    explanation: "Ánh sáng đời sống tốt lành của người Kitô hữu giúp mọi người nhận biết và tôn vinh Chúa Cha.",
    source: "Mt 5,13-16",
  },
  {
    topicCode: "CD_KT_01",
    difficulty: "UNDERSTAND",
    stem: "Mối Phúc thứ nhất trong Tin Mừng Matthêu nói: 'Phúc thay ai có tâm hồn nghèo khó, vì...'",
    options: [
      "Nước Trời là của họ",
      "Họ sẽ được giàu sang trần thế",
      "Họ sẽ không bao giờ mệt mỏi",
      "Họ sẽ được làm vua",
    ],
    correctIdx: 0,
    explanation: "Người có tâm hồn nghèo khó là người biết khiêm nhường và tín thác trọn vẹn vào Thiên Chúa.",
    source: "Mt 5,3",
  },
  {
    topicCode: "CD_KT_01",
    difficulty: "UNDERSTAND",
    stem: "Cuối Tin Mừng Matthêu (Mt 28,19), Chúa Giêsu Phục Sinh trao cho các Tông đồ sứ mạng nào?",
    options: [
      "Đi làm cho muôn dân trở thành môn đệ và làm phép rửa nhân danh Cha và Con và Thánh Thần",
      "Ở yên một chỗ không đi đâu cả",
      "Chỉ rao giảng trong một ngôi làng nhỏ",
      "Quay về làm nghề đánh cá như cũ",
    ],
    correctIdx: 0,
    explanation: "Chúa Giêsu sai Hội Thánh đi loan báo Tin Mừng cho muôn dân và hứa ở cùng luôn mãi.",
    source: "Mt 28,19-20",
  },

  // =========================================================================
  // BÀI 5 (KINH THÁNH): CÁC DỤ NGÔN NƯỚC TRỜI (CD_KT_02) - 10 câu
  // =========================================================================
  {
    topicCode: "CD_KT_02",
    difficulty: "REMEMBER",
    stem: "Dụ ngôn trong Tin Mừng là gì?",
    options: [
      "Câu chuyện ngắn gần gũi Chúa Giêsu kể để dạy bài học về Nước Trời",
      "Một bài thơ dài về thiên nhiên",
      "Một bản danh sách tên các vị vua",
      "Một câu chuyện cổ tích giải trí",
    ],
    correctIdx: 0,
    explanation: "Chúa Giêsu dùng những hình ảnh đời thường trong dụ ngôn để giúp mọi người dễ hiểu mầu nhiệm Nước Trời.",
    source: "Mt 13,34; GLHTCG 546",
  },
  {
    topicCode: "CD_KT_02",
    difficulty: "REMEMBER",
    stem: "Trong dụ ngôn Người Gieo Giống (Mt 13), hạt giống tượng trưng cho điều gì?",
    options: ["Lời Thiên Chúa", "Tiền bạc", "Hạt gạo hằng ngày", "Thời tiết"],
    correctIdx: 0,
    explanation: "Hạt giống chính là Lời Thiên Chúa được gieo vào lòng mỗi người.",
    source: "Mt 13,18-23",
  },
  {
    topicCode: "CD_KT_02",
    difficulty: "REMEMBER",
    stem: "Trong dụ ngôn Người Gieo Giống, hạt rơi xuống đâu thì trổ sinh hoa trái dồi dào gấp trăm, gấp sáu mươi?",
    options: ["Đất tốt", "Ven đường", "Nơi sỏi đá", "Bụi gai"],
    correctIdx: 0,
    explanation: "Đất tốt tượng trưng cho người lắng nghe, hiểu và đem Lời Chúa ra thực hành.",
    source: "Mt 13,8.23",
  },
  {
    topicCode: "CD_KT_02",
    difficulty: "REMEMBER",
    stem: "Trong dụ ngôn Hạt Cải, Nước Trời được ví như hạt cải nhỏ bé nhưng khi lớn lên sẽ ra sao?",
    options: [
      "Trở thành cây lớn để chim trời đến làm tổ",
      "Vẫn mãi nhỏ bé không lớn được",
      "Nhanh chóng bị khô héo",
      "Không có cành lá nào",
    ],
    correctIdx: 0,
    explanation: "Nước Trời khởi đầu nhỏ bé khiêm tốn nhưng có sức sống mãnh liệt và lan tỏa rộng lớn.",
    source: "Mt 13,31-32",
  },
  {
    topicCode: "CD_KT_02",
    difficulty: "REMEMBER",
    stem: "Trong dụ ngôn Kho Báu giấu trong ruộng, người tìm thấy kho báu đã làm gì?",
    options: [
      "Vui mừng đi bán tất cả những gì mình có để mua thửa ruộng ấy",
      "Bỏ đi và quên mất kho báu",
      "Kể cho mọi người rồi không mua",
      "Chờ đến năm sau mới quay lại",
    ],
    correctIdx: 0,
    explanation: "Nước Trời quý giá hơn mọi sự trên đời, đáng để ta ưu tiên chọn lựa trên hết.",
    source: "Mt 13,44",
  },
  {
    topicCode: "CD_KT_02",
    difficulty: "REMEMBER",
    stem: "Trong dụ ngôn Cỏ Lùng giữa ruộng lúa, ông chủ bảo các đầy tớ xử lý cỏ lùng thế nào?",
    options: [
      "Cứ để cả lúa và cỏ lùng lớn lên cho tới mùa gặt",
      "Nhổ ngay lập tức dù có hại đến lúa",
      "Đốt cả thửa ruộng",
      "Bỏ hoang ruộng không thu hoạch",
    ],
    correctIdx: 0,
    explanation: "Thiên Chúa kiên nhẫn nhân hậu, chờ đợi con người hoán cải cho đến ngày phán xét.",
    source: "Mt 13,29-30",
  },
  {
    topicCode: "CD_KT_02",
    difficulty: "REMEMBER",
    stem: "Trong dụ ngôn Viên Ngọc Quý, người thương gia đã làm gì khi tìm được viên ngọc tuyệt đẹp?",
    options: [
      "Bán mọi thứ mình có để mua viên ngọc ấy",
      "Chê viên ngọc quá đắt nên bỏ đi",
      "Giữ lại tiền và không mua",
      "Đổi lấy một món đồ bình thường",
    ],
    correctIdx: 0,
    explanation: "Tình yêu Thiên Chúa và Nước Trời là viên ngọc quý giá nhất cuộc đời.",
    source: "Mt 13,45-46",
  },
  {
    topicCode: "CD_KT_02",
    difficulty: "UNDERSTAND",
    stem: "Trong dụ ngôn Men Trong Bột (Mt 13,33), nắm men nhỏ làm dậy cả thúng bột dạy ta bài học gì?",
    options: [
      "Mỗi việc tốt nhỏ bé của em đều có thể lan tỏa điều thiện cho xung quanh",
      "Chỉ người lớn mới làm được việc tốt",
      "Việc nhỏ không có ý nghĩa gì",
      "Nước Trời không ảnh hưởng đến đời sống hằng ngày",
    ],
    correctIdx: 0,
    explanation: "Người Kitô hữu được mời gọi làm men yêu thương biến đổi gia đình và trường lớp tốt đẹp hơn.",
    source: "Mt 13,33",
  },
  {
    topicCode: "CD_KT_02",
    difficulty: "UNDERSTAND",
    stem: "Trong dụ ngôn Người Gieo Giống, bụi gai làm nghẹt hạt giống tượng trưng cho điều gì?",
    options: [
      "Nỗi lo lắng sự đời và ham mê của cải làm ta quên Lời Chúa",
      "Lòng sốt sắng cầu nguyện mỗi ngày",
      "Sự siêng năng học giáo lý",
      "Lòng bác ái giúp đỡ bạn bè",
    ],
    correctIdx: 0,
    explanation: "Sự ham mê của cải và lo toan ích kỷ dễ làm Lời Chúa không sinh hoa trái trong tâm hồn.",
    source: "Mt 13,22",
  },
  {
    topicCode: "CD_KT_02",
    difficulty: "UNDERSTAND",
    stem: "Để trở thành 'mảnh đất tốt' đón nhận Lời Chúa, em nên thực hành điều gì mỗi ngày?",
    options: [
      "Chăm chú nghe Lời Chúa, siêng năng cầu nguyện và sống vâng lời, bác ái",
      "Chỉ nghe rồi quên ngay khi ra khỏi nhà thờ",
      "Không cần đọc kinh hay đi lễ Chúa Nhật",
      "Hay giận dỗi và nói dối",
    ],
    correctIdx: 0,
    explanation: "Lắng nghe Lời Chúa và thực hành trong những việc nhỏ hằng ngày sẽ trổ sinh nhiều hoa trái tốt đẹp.",
    source: "Mt 13,23",
  },
];

async function main() {
  const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
  const serviceEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;

  if (!spreadsheetId || !serviceEmail || !privateKey) {
    throw new Error("Thiếu cấu hình Google Sheets trong .env.local");
  }

  const store = new GoogleSheetsStore({
    spreadsheetId,
    serviceAccountEmail: serviceEmail,
    privateKey,
  });

  // Load existing metadata in 1 batch read
  const [classes, lessons, topics, users, existingQuestions, policies] =
    await Promise.all([
      store.getAll("Classes"),
      store.getAll("Lessons"),
      store.getAll("Topics"),
      store.getAll("Users"),
      store.getAll("Questions"),
      store.getAll("ApprovalPolicies"),
    ]);

  const cls =
    classes.find((c) => (c.code ?? "").toUpperCase() === "CHIEN_CON_1") ??
    classes.find((c) => (c.name ?? "").toLowerCase().includes("chiên con 1"));

  if (!cls) {
    throw new Error("Không tìm thấy lớp Chiên Con 1 trong Google Sheets.");
  }

  const adminUser =
    users.find((u) => u.status === "ACTIVE") ?? { id: "system_seed" };
  const actorId = adminUser.id;
  const policyId = policies[0]?.id ?? "pol_doctrine";

  const topicByCode = new Map(
    topics.map((t) => [(t.code ?? "").toUpperCase(), t])
  );
  const lessonById = new Map(lessons.map((l) => [l.id, l]));
  const existingHashes = new Set(existingQuestions.map((q) => q.content_hash));

  const ts = nowIso();
  const questionRows: RowObject[] = [];
  const versionRows: RowObject[] = [];
  const optionRows: RowObject[] = [];
  const questionLessonRows: RowObject[] = [];
  const submissionRows: RowObject[] = [];
  const approvalRows: RowObject[] = [];

  let seq = existingQuestions.length;
  let skipped = 0;

  for (const spec of QUESTIONS_DATA) {
    const topic = topicByCode.get(spec.topicCode.toUpperCase());
    if (!topic) {
      throw new Error(
        `Không tìm thấy chủ đề ${spec.topicCode}. Hãy chạy seed-curriculum-sample.ts trước.`
      );
    }
    const lesson = topic.lesson_id ? lessonById.get(topic.lesson_id) : undefined;
    const subjectId = topic.subject_id || "sub_giao_ly";
    const contentGroup =
      subjectId === "sub_kinh_thanh" ? "BIBLE" : "DOCTRINE";
    const hash = computeQuestionHash(spec.stem, subjectId, cls.id);

    if (existingHashes.has(hash)) {
      skipped++;
      continue;
    }
    existingHashes.add(hash);

    seq++;
    const questionId = createId("qst");
    const versionId = createId("qvr");
    const submissionId = createId("subm");
    const code = `NHCH-${cls.code.toUpperCase()}-${String(seq).padStart(4, "0")}`;
    const keys = ["A", "B", "C", "D"] as const;
    const correctKey = keys[spec.correctIdx];

    questionRows.push({
      id: questionId,
      code,
      class_id: cls.id,
      subject_id: subjectId,
      lesson_id: lesson?.id ?? "",
      topic_id: topic.id,
      content_group: contentGroup,
      question_type: "SINGLE_CHOICE",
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
      answer_key_json: JSON.stringify({ text: correctKey }),
      explanation_html: spec.explanation,
      rubric_json: JSON.stringify({ text: "" }),
      suggested_points: "1",
      source_reference: spec.source,
      notes: "Bộ 50 câu hỏi chuẩn lớp Chiên Con 1 (đã phê duyệt)",
      attachment_ids_json: "[]",
      version_status: "APPROVED",
      created_at: ts,
      created_by: actorId,
    });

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

    if (lesson?.id) {
      questionLessonRows.push({
        id: createId("qls"),
        question_id: questionId,
        lesson_id: lesson.id,
        class_id: cls.id,
        created_at: ts,
        created_by: actorId,
      });
    }

    submissionRows.push({
      id: submissionId,
      question_id: questionId,
      question_version_id: versionId,
      policy_id: policyId,
      submitted_by: actorId,
      submitted_at: ts,
      current_step: "2",
      required_steps: "2",
      status: "APPROVED",
      batch_import_id: "seed_chien_con_1_50",
      updated_at: ts,
    });

    approvalRows.push({
      id: createId("apr"),
      submission_id: submissionId,
      question_id: questionId,
      question_version_id: versionId,
      step_number: "2",
      submitted_by: actorId,
      reviewer_id: actorId,
      action: "APPROVE",
      reason: "Phê duyệt bộ 50 câu hỏi chuẩn lớp Chiên Con 1",
      status_before: "PENDING",
      status_after: "APPROVED",
      ai_review_snapshot_json: "{}",
      created_at: ts,
    });
  }

  if (questionRows.length === 0) {
    console.log(`Tất cả 50 câu hỏi đã tồn tại sẵn (bỏ qua ${skipped} câu trùng).`);
    return;
  }

  // Batch insert into Google Sheets (ONLY 6 write requests total!)
  console.log(`Đang ghi ${questionRows.length} câu hỏi (${optionRows.length} đáp án) vào Google Sheets...`);
  await store.insertMany("QuestionVersions", versionRows);
  await store.insertMany("QuestionOptions", optionRows);
  await store.insertMany("Questions", questionRows);
  if (questionLessonRows.length > 0) {
    await store.insertMany("QuestionLessons", questionLessonRows);
  }
  await store.insertMany("QuestionSubmissions", submissionRows);
  await store.insertMany("QuestionApprovals", approvalRows);

  console.log(
    `=== HOÀN TẤT: Đã thêm thành công ${questionRows.length} câu hỏi ĐÃ PHÊ DUYỆT cho lớp ${cls.name} (bỏ qua ${skipped} câu trùng) ===`
  );
}

main().catch((err) => {
  console.error("Lỗi tạo 50 câu hỏi:", err);
  process.exit(1);
});

