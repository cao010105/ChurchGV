/**
 * Danh mục chuẩn cố định Chương trình Giáo lý Hiệp Thông 1 đến Hiệp Thông 12
 * Nguồn chính thức: Ban Giáo lý Tổng Giáo phận Sài Gòn (tgpsaigon.net).
 * Tuyệt đối giữ nguyên tiêu đề từ sách giáo lý, không tự ý thêm/bịa nội dung.
 */

export interface HiepThongLessonSpec {
  lessonNumber: number;
  code: string;
  /** Tiêu đề đầy đủ theo sách: "HT X - Gặp gỡ Y: <Tên bài>" */
  title: string;
  /** Tên bài ngắn gọn dùng làm tên Chủ đề tương ứng */
  topicName: string;
}

export interface HiepThongLevelSpec {
  level: number;
  code: string;
  name: string;
  suggestedClassNames: string[];
  lessons: HiepThongLessonSpec[];
}

function buildLevel(
  level: number,
  suggestedClassNames: string[],
  titles: readonly string[]
): HiepThongLevelSpec {
  const code = `HT_${level}`;
  return {
    level,
    code,
    name: `Giáo Lý Hiệp Thông ${level}`,
    suggestedClassNames,
    lessons: titles.map((topicName, idx) => {
      const lessonNumber = idx + 1;
      const numPad = String(lessonNumber).padStart(2, "0");
      return {
        lessonNumber,
        code: `HT${level}_GG${numPad}`,
        title: `HT ${level} - Gặp gỡ ${lessonNumber}: ${topicName}`,
        topicName,
      };
    }),
  };
}

export const HIEP_THONG_LEVELS: readonly HiepThongLevelSpec[] = [
  buildLevel(1, ["Chiên Con 1", "Khai Tâm 1"], [
    "Chúa Giêsu muốn con đến với Chúa",
    "Chúa Giêsu tỏ cho con biết Chúa Cha",
    "Chúa Cha dựng nên trời đất và biển khơi",
    "Chúa Cha dựng nên mặt trời và mặt trăng",
    "Chúa Cha dựng nên chim trời và cá biển",
    "Chúa Cha cho cây lớn lên và sinh hoa trái",
    "Thiên Chúa dựng nên trời đất muôn vật",
    "Chúa Cha cho con được làm người",
    "Chúa Cha cho con biết suy nghĩ và yêu thương",
    "Chúa Cha cho con biết làm việc",
    "Chúa Cha cho con làm chủ trái đất",
    "Chúa cho con làm người, con cám ơn Chúa",
    "Chúa Cha ban Chúa Giêsu cho chúng ta",
    "Chúa Giêsu sinh ra ở Bêlem",
    "Chúa Giêsu lớn lên ở Nadarét",
    "Chúa Giêsu yêu mến Chúa Cha hết lòng",
    "Chúa Giêsu yêu thương hết mọi người",
    "Lạy Chúa Giêsu, con yêu mến Chúa",
    "Chúa Giêsu là mục tử nhân lành",
    "Chúa Giêsu chịu chết trên thập giá vì yêu thương con",
    "Chúa Giêsu sống lại",
    "Chúa Giêsu ban Thánh Thần cho con",
    "Chúa Thánh Thần giúp con trở nên người con ngoan của Thiên Chúa",
    "Con chúc tụng Chúa luôn",
  ]),
  buildLevel(2, ["Chiên Con 2", "Rước Lễ 1"], [
    "Chúa Giêsu mời con ở lại với Chúa",
    "Chúa Giêsu cầu nguyện với Chúa Cha",
    "Chúa Giêsu tỏ cho con biết Chúa Cha dựng nên trời đất muôn vật",
    "Nhờ Chúa Giêsu, con biết Chúa Cha dựng nên con người",
    "Chúa Giêsu tỏ cho con biết Chúa Cha yêu thương và chăm sóc mọi loài",
    "Chúa Giêsu tỏ cho con biết Chúa Cha yêu thương hết mọi người",
    "Con cám ơn Chúa Giêsu đã tỏ cho con biết Chúa Cha",
    "Chúa Giêsu sinh ra ở Bêlem",
    "Chúa Giêsu được các nhà chiêm tinh viếng thăm",
    "Chúa Giêsu được tiến dâng trong đền thờ",
    "Chúa Giêsu ở lại trong đền thờ",
    "Con yêu mến Chúa Giêsu, Đấng cứu độ con",
    "Chúa Giêsu chịu phép rửa",
    "Chúa Giêsu kêu gọi các môn đệ",
    "Chúa Giêsu dự tiệc cưới Cana",
    "Chúa Giêsu chữa lành người mù",
    "Chúa Giêsu tha thứ cho người tội lỗi",
    "Con ở lại trong tình yêu của Chúa",
    "Chúa Giêsu bị chống đối",
    "Chúa Giêsu hiến mạng sống vì con",
    "Chúa Giêsu sống lại vinh hiển",
    "Chúa Giêsu ban Thánh Thần của Ngài cho con",
    "Chúa Thánh Thần làm cho con trở nên con Thiên Chúa",
    "Chúa đã tạo dựng nên con, cứu chuộc và thánh hóa con",
  ]),
  buildLevel(3, ["Ấu 1", "Rước Lễ 2"], [
    "Con sống theo gương Chúa Giêsu",
    "Con yêu mến Thiên Chúa",
    "Con yêu thương mọi người",
    "Con thảo kính cha mẹ",
    "Con tôn trọng và bảo vệ sự sống",
    "Con tôn trọng thân thể",
    "Con tôn trọng của cải Chúa ban",
    "Con sống thành thật",
    "Con làm mất lòng Chúa khi không sống như Chúa dạy",
    "Con hối hận và xin Chúa thứ tha",
    "Con thú nhận tội lỗi",
    "Con đón nhận lòng thương xót và ơn tha thứ của Chúa",
    "Chúa Giêsu cho chúng ta tham dự vào Tiệc Thánh của Ngài",
    "Trong Thánh lễ, chúng ta tạ ơn Thiên Chúa",
    "Chúng ta dâng lễ với cộng đoàn",
    "Chúa Giêsu sống với chúng ta trong Thánh lễ",
    "Chúa Giêsu ban Lời cho chúng ta",
    "Chúng ta đón nhận Lời Chúa",
    "Chúng ta dâng lên Chúa bánh và rượu",
    "Chúa Giêsu dâng mình làm của lễ tạ ơn Chúa Cha",
    "Chúng ta dâng mình làm của lễ tạ ơn Chúa Cha nhờ Chúa Giêsu",
    "Chúa Giêsu ban Mình và Máu Ngài cho chúng ta",
    "Chúng ta lãnh nhận Mình và Máu Chúa Giêsu",
    "Chúng ta được sai đi để phục vụ Nước Trời",
  ]),
  buildLevel(4, ["Ấu 2", "Thiếu 1"], [
    "Thiên Chúa muốn cứu độ mọi người nên chuẩn bị cho Ngài một Dân",
    "Thiên Chúa chọn ông Áp-ra-ham làm Cha của dân được tuyển chọn",
    "Thiên Chúa thử luyện lòng tin của ông Áp-ra-ham",
    "Thiên Chúa ban phúc lành cho ông I-xa-ác",
    "Thiên Chúa chọn ông Gia-cóp làm tổ phụ của 12 chi tộc Ít-ra-en",
    "Thiên Chúa chọn ông Giu-se để cứu dân Ít-ra-en khỏi nạn đói",
    "Thiên Chúa là Chúa các Tổ phụ",
    "Thiên Chúa sai ông Mô-sê đi giải thoát dân Ít-ra-en",
    "Thiên Chúa giải thoát dân Ít-ra-en ra khỏi Ai Cập",
    "Thiên Chúa ban giao ước cho dân Ít-ra-en",
    "Thiên Chúa chọn ông Giô-suê để đưa Dân Ít-ra-en vào đất hứa",
    "Thiên Chúa là Đấng cứu độ chúng ta",
    "Thiên Chúa ban cho ông Samson sức mạnh để giúp dân thoát khỏi tay người Philitinh",
    "Thiên Chúa chọn ông Samuen để giúp dân quay về với Thiên Chúa",
    "Thiên Chúa chọn ông Saun làm vua dân Itraen",
    "Thiên Chúa chọn ông Đa-vít làm vua để thống nhất vương quốc Ít-ra-en",
    "Thiên Chúa ban cho Vua Salomon sự khôn ngoan để cai trị dân It-ra-en",
    "Thiên Chúa là mục tử chăn dắt chúng ta",
    "Thiên Chúa chọn ông Ê-li-a làm ngôn sứ để làm chứng về Thiên Chúa duy nhất",
    "Thiên Chúa chọn ông I-sai-a làm ngôn sứ để loan báo Đấng Cứu Độ",
    "Thiên Chúa chọn ông Giê-rê-mi-a để loan báo một giao ước mới",
    "Thiên Chúa chọn ông Ê-dê-ki-en làm ngôn sứ để củng cố niềm hy vọng cho dân bị lưu đày",
    "Thiên Chúa chọn ông Gioan Tẩy Giả để chuẩn bị một dân sẵn sàng đón Chúa",
    "Chúng ta vui mừng vì luôn có Chúa đồng hành",
  ]),
  buildLevel(5, ["Thiếu 1", "Thiếu 2"], [
    "Chúa Giêsu rao giảng Nước Trời",
    "Chúa Giêsu quy tụ mọi người trong Nước Trời",
    "Chúa Giêsu giảng về Tám Mối Phúc Thật",
    "Chúa Giêsu kêu gọi các môn đệ và hình thành Nhóm Mười Hai",
    "Chúa Giêsu huấn luyện các Tông đồ và sai các ông đi rao giảng",
    "Chúa Giêsu đặt ông Phêrô làm thủ lãnh các Tông đồ",
    "Chúng ta tin và đón nhận Chúa Giêsu",
    "Chúa Giêsu ban cho các tông đồ điều răn mới",
    "Chúa Giêsu lập Bí tích Thánh Thể",
    "Chúa Giêsu chịu chết trên thánh giá",
    "Chúa Giêsu ban Thánh Thần của Ngài cho các tông đồ",
    "Chúng ta hạnh phúc được sống trong gia đình của Thiên Chúa",
    "Các Tông đồ được tràn đầy Thánh Thần",
    "Các Tông đồ mạnh dạn rao giảng Tin Mừng",
    "Các Tông đồ làm nhiều dấu lạ điềm thiêng",
    "Các Tông đồ can đảm làm chứng cho Thiên Chúa",
    "Các Tông đồ đặt tay và ban Thánh Thần cho dân Samaria",
    "Chúng ta yêu mến và vâng phục các vị lãnh đạo trong Hội Thánh",
    "Cộng đoàn tín hữu đầu tiên",
    "Các tín hữu chuyên cần nghe các Tông đồ giảng dạy",
    "Các tín hữu siêng năng tham dự lễ bẻ bánh và cầu nguyện không ngừng",
    "Các tín hữu hợp nhất với nhau và để mọi sự là của chung",
    "Các tín hữu đầu tiên làm chứng cho Tin Mừng",
    "Chúng ta yêu mến và hiệp nhất với mọi người trong Hội Thánh",
  ]),
  buildLevel(6, ["Thiếu 2", "Thêm Sức 1"], [
    "Chúng ta được làm con Thiên Chúa nhờ Bí tích Rửa Tội",
    "Chúng ta được tháp nhập vào Đức Kitô nhờ Bí tích Rửa Tội",
    "Chúng ta được tháp nhập vào Hội Thánh nhờ Bí tích Rửa Tội",
    "Chúng ta sống trọn vẹn ơn làm con Chúa nhờ Bí tích Thêm Sức",
    "Chúng ta được gắn bó mật thiết hơn với Chúa Giêsu nhờ Bí tích Thêm Sức",
    "Chúng ta được gắn bó mật thiết hơn với Hội Thánh nhờ Bí tích Thêm Sức",
    "Chúng ta lãnh nhận Bí tích Thêm Sức",
    "Chúng ta sống trong giáo xứ",
    "Chúng ta sống trong giáo phận",
    "Chúng ta sống trong Hội Thánh tại Việt Nam",
    "Chúng ta sống trong Hội Thánh toàn cầu",
    "Chúng ta yêu mến và gắn bó với Hội Thánh",
    "Chúng ta sống trong Hội Thánh hiệp nhất",
    "Chúng ta sống trong Hội Thánh duy nhất",
    "Chúng ta sống trong Hội Thánh thánh thiện",
    "Chúng ta sống trong Hội Thánh Công Giáo",
    "Chúng ta sống trong Hội Thánh Tông Truyền",
    "Chúng ta hạnh phúc được sống trong Hội Thánh",
    "Cùng với Hội Thánh chúng ta thờ phượng Thiên Chúa",
    "Cùng với Hội Thánh, chúng ta sống và loan báo Tin Mừng",
    "Cùng với Hội Thánh, chúng ta sống ơn gọi nên thánh",
    "Cùng với Hội Thánh, chúng ta mừng kính các Thánh và cầu nguyện cho các Linh hồn",
    "Cùng với Hội Thánh, chúng ta mong đợi ngày Chúa lại đến",
    "Chúng ta tôn kính và yêu mến Mẹ Maria",
  ]),
  buildLevel(7, ["Thiếu 3", "Thêm Sức 2"], [
    "Phúc được sống trong một thế giới kỳ diệu",
    "Phúc được làm người",
    "Phúc được làm người nam hay người nữ",
    "Phúc được làm chủ muôn loài muôn vật",
    "Phúc được làm con Thiên Chúa",
    "Phúc được làm môn đệ Chúa Giêsu",
    "Phúc là đền thờ của Chúa Thánh Thần",
    "Phúc được là dân riêng của Chúa",
    "Phúc cho người hiền lành và khiêm nhường",
    "Phúc cho người biết chấp nhận chính mình",
    "Phúc cho người biết tín thác vào Chúa",
    "Phúc cho người biết đón nhận anh chị em",
  ]),
  buildLevel(8, ["Nghĩa 1", "Bao Đồng 1"], [
    "Phúc được sống với Cha Mẹ trong gia đình",
    "Phúc được sống với anh chị em trong gia đình",
    "Phúc được sống với Thầy Cô",
    "Phúc được sống với bạn bè",
    "Phúc được sống tình con thảo với Chúa Cha",
    "Phúc được sống tình bạn với Chúa Giêsu",
    "Phúc được sống với Chúa Thánh Thần",
    "Phúc được sống với anh chị em trong Giáo Hội",
    "Phúc cho người biết sống chan hòa với mọi người",
    "Phúc cho người biết xây dựng công lý và hòa bình",
    "Phúc cho người biết yêu thương mọi người",
    "Phúc cho người biết phục vụ mọi người",
  ]),
  buildLevel(9, ["Nghĩa 2", "Bao Đồng 2"], [
    "Phúc được làm người tự do",
    "Phúc được tự do chọn lựa",
    "Phúc được tự do lãnh trách nhiệm",
    "Phúc được tự do nhờ giữ lề luật",
    "Phúc được làm con cái tự do của Thiên Chúa",
    "Phúc được tự do nhờ Đức Kitô",
    "Phúc được tự do trong Thánh Thần",
    "Phúc được sống tự do trong Hội Thánh",
    "Phúc được tự do thờ phượng Thiên Chúa",
    "Phúc được tự do vâng phục Thiên Chúa",
    "Phúc được tự do để yêu thương",
    "Phúc được tự do để phục vụ",
  ]),
  buildLevel(10, ["Nghĩa 3", "Vào Đời 1"], [
    "Phúc được biết mình",
    "Phúc được sống thật với mình",
    "Phúc được sống hết mình",
    "Phúc được vượt lên chính mình",
    "Phúc được yêu thương",
    "Phúc được cứu độ",
    "Phúc được lớn lên trong niềm vui",
    "Phúc được sống chung một nhà",
    "Phúc cho người khôn ngoan",
    "Phúc cho người công bằng",
    "Phúc cho người can đảm",
    "Phúc cho người tiết độ",
  ]),
  buildLevel(11, ["Hiệp 1", "Vào Đời 2"], [
    "Phúc được sống cho người khác",
    "Phúc được hiểu biết người, hơn được người hiểu biết",
    "Phúc được yêu mến người hơn được người mến yêu",
    "Phúc được an ủi người hơn được người ủi an",
    "Phúc được nên hoàn thiện như Cha trên trời",
    "Phúc được nên bạn tâm giao của Chúa Giêsu",
    "Phúc được nên thánh nhờ Thánh Thần",
    "Phúc được nên thánh trong cộng đoàn",
    "Phúc được kêu gọi hiến dâng và phục vụ",
    "Phúc được hiến dâng và phục vụ trong đời sống hôn nhân",
    "Phúc được hiến dâng và phục vụ trong đời sống Linh mục",
    "Phúc được hiến dâng và phục vụ trong đời sống Tu sĩ",
  ]),
  buildLevel(12, ["Hiệp 2", "Dự Trưởng"], [
    "Phúc được làm việc để thực hiện giấc mơ trong cuộc đời",
    "Phúc được làm việc để nuôi sống bản thân và hoàn thiện nhân cách",
    "Phúc được làm việc để nuôi sống gia đình và tham gia vào đời sống xã hội",
    "Phúc được chọn ngành nghề hợp với tính cách và khả năng",
    "Phúc được làm việc để cộng tác vào chương trình sáng tạo của Chúa Cha",
    "Phúc được làm việc để cộng tác vào công trình cứu độ của Đức Kitô",
    "Phúc được làm việc để cộng tác vào công trình thánh hóa của Chúa Thánh Thần",
    "Phúc được làm việc để cộng tác vào công cuộc xây dựng Nước Trời của Hội Thánh",
    "Phúc được góp phần xây dựng một xã hội chân thật",
    "Phúc được góp phần xây dựng một xã hội tự do",
    "Phúc được góp phần xây dựng một xã hội công bằng",
    "Phúc được góp phần xây dựng một xã hội yêu thương",
  ]),
] as const;

export function getHiepThongLevel(level: number): HiepThongLevelSpec | undefined {
  return HIEP_THONG_LEVELS.find((item) => item.level === level);
}

/**
 * Xác định lớp đang học Giáo Lý Hiệp Thông cấp mấy dựa trên danh sách bài học của lớp đó.
 */
export function detectHiepThongLevelFromLessons(
  classLessons: Array<{ title?: string; chapter_name?: string; code?: string }>
): HiepThongLevelSpec | null {
  for (const lesson of classLessons) {
    const chapterMatch = lesson.chapter_name?.match(/Giáo Lý Hiệp Thông\s+(\d+)/i);
    if (chapterMatch) {
      const found = getHiepThongLevel(Number(chapterMatch[1]));
      if (found) return found;
    }
    const titleMatch = lesson.title?.match(/^HT\s+(\d+)\s*-/i);
    if (titleMatch) {
      const found = getHiepThongLevel(Number(titleMatch[1]));
      if (found) return found;
    }
    const codeMatch = lesson.code?.match(/^HT(\d+)_/i);
    if (codeMatch) {
      const found = getHiepThongLevel(Number(codeMatch[1]));
      if (found) return found;
    }
  }
  return null;
}

