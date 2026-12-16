// Mốc điều hướng là số trang PDF (tính từ 1), không phải số in trên giấy.
// Bản Nam phái TV34 không có bookmark; đối chiếu mục lục PDF 5–9 và các tiêu đề.
export const BOOKS = {
  default: {
    file: 'giao-trinh-phi-tinh.pdf', offset: 2,
    chapters: [
      ['', [
        [1, 'Mục lục'], [5, 'Giới thiệu'], [9, 'Ba trụ cột'], [11, 'Phương viên'],
        [15, 'Kỵ chuyển Kỵ'], [17, 'Lộc chuyển Kỵ'], [19, 'Quyền chuyển Kỵ'],
        [20, 'Xuyến liên Thể Dụng'], [65, 'Lộc Kỵ hợp tham'], [85, 'Phụ lục tượng ý'],
        [151, 'Ví dụ Phương viên'],
      ]],
    ],
  },
  'nam-phai': {
    file: 'tu-vi-nam-phai.pdf', offset: 10, lastNumberedPage: 998,
    chapters: [
      ['Mở đầu', [[1, 'Bìa sách'], [3, 'Lời tựa'], [5, 'Mục lục']]],
      ['Chương I · Lá số tử vi', [
        [11, 'Khái quát về lá số tử vi'], [14, 'Bát quái, địa chi và ngũ hành'], [15, 'Ngũ hành cục'],
        [16, 'Mười hai con giáp'], [17, 'Chủ mệnh, chủ thân và đẩu quân'],
        [18, 'Lập tứ trụ và lá số tử vi'], [34, 'Luận mệnh dựa vào tháng sinh'],
      ]],
      ['Chương II · Mười hai cung', [
        [38, 'Mười hai cung'], [42, 'Cung Mệnh'], [60, 'Cung Thân'], [63, 'Quan hệ giữa Mệnh và Thân'],
        [64, 'Huynh Đệ'], [66, 'Phu Thê'], [67, 'Tử Nữ'], [69, 'Tài Bạch'], [72, 'Tật Ách'],
        [74, 'Thiên Di'], [76, 'Bộc Dịch và Quan Lộc'], [77, 'Điền Trạch'], [83, 'Phúc Đức'], [85, 'Phụ Mẫu'],
      ]],
      ['Chương III · Diệu tinh', [
        [87, 'Diệu tinh tổng luận'], [100, 'Thuật ngữ về diệu tinh và 12 cung'],
        [102, 'Tử Vi'], [150, 'Thiên Cơ'], [191, 'Thái Dương'], [232, 'Vũ Khúc'], [269, 'Thiên Đồng'],
        [300, 'Liêm Trinh'], [341, 'Thiên Phủ'], [370, 'Thái Âm'], [407, 'Tham Lang'], [446, 'Cự Môn'],
        [483, 'Thiên Tướng'], [512, 'Thiên Lương'], [548, 'Thất Sát'], [583, 'Phá Quân'],
      ]],
      ['Chương III · Phụ tinh và Tứ Hóa', [
        [615, 'Văn Xương'], [630, 'Văn Khúc'], [639, 'Tả Phù'], [648, 'Hữu Bật'],
        [653, 'Thiên Khôi'], [660, 'Thiên Việt'], [663, 'Kình Dương'], [676, 'Đà La'],
        [683, 'Hỏa Tinh'], [694, 'Linh Tinh'], [701, 'Thiên Không'], [708, 'Địa Kiếp'],
        [712, 'Lộc Tồn'], [724, 'Thiên Mã'], [730, 'Hóa Lộc'], [745, 'Hóa Quyền'],
        [753, 'Hóa Khoa'], [762, 'Hóa Kỵ'], [779, 'Thiên Hình'], [784, 'Thiên Diêu'],
        [789, 'Hàm Trì'], [790, 'Hồng Loan'], [796, 'Thiên Hỉ'], [797, 'Thiên Khốc và Thiên Hư'],
        [799, 'Tam Đài và Bát Tọa'], [800, 'Long Trì và Phượng Các'], [801, 'Tuế Kiến (Thái Tuế)'],
        [803, 'Thiên Tài, Thiên Thọ, Ân Quang, Thiên Quý'], [804, 'Thiên Quan, Thiên Phúc, Đài Phụ, Phong Cáo'],
        [805, 'Cô Thần, Quả Tú'], [806, 'Phi Liêm, Giải Thần, Âm Sát'], [807, 'Phá Toái, Thiên Vu'],
        [808, 'Thiên Nguyệt, Thiên Thương, Thiên Sứ'], [809, 'Tiệt Không, Tuần Không'],
        [810, 'Bác Sĩ đến Tấu Sách'], [811, 'Phi Liêm đến Quan Phủ'], [812, 'Tràng Sinh đến Lâm Quan'],
        [813, 'Đế Vượng đến Mộ'], [814, 'Tuyệt đến Tuế Dịch'], [815, 'Tức Thần đến Thiên Sát'],
        [816, 'Chỉ Bối đến Tang Môn'], [817, 'Quán Sách đến Long Đức'], [818, 'Bạch Hổ đến Điếu Khách'], [819, 'Bệnh Phù'],
      ]],
      ['Chương III · Thập thiên can Tứ Hóa', [
        [820, 'Thập thiên can Tứ Hóa'], [822, 'Tác động giữa các sao Tứ Hóa'],
        [823, 'Can Giáp'], [826, 'Can Ất'], [830, 'Can Bính'], [833, 'Can Đinh'], [837, 'Can Mậu'],
        [840, 'Can Kỷ'], [843, 'Can Canh'], [847, 'Can Tân'], [849, 'Can Nhâm'], [851, 'Can Quý'],
      ]],
      ['Chương IV · Lưu niên đẩu quân', [
        [855, 'Lưu niên, lưu nguyệt, lưu nhật, lưu thời'], [856, 'Quy tắc suy luận cơ bản'],
        [858, 'Quy tắc về lưu nguyệt và lưu nhật'],
      ]],
      ['Chương V · Suy luận và phân loại', [
        [872, 'Các bước suy luận'], [873, 'Đại hạn và lưu niên'], [874, 'Phân loại quy tắc suy luận'],
        [875, 'Nghề nghiệp và sự nghiệp'], [893, 'Sức khỏe, bệnh tật và tuổi thọ'], [909, 'Tội phạm và thời gian ngồi tù'],
        [913, 'Lựa chọn vợ chồng và kết hôn'], [929, 'Cách cục liên quan đến hôn nhân'],
        [954, 'Của cải và nguồn tài chính'], [967, 'Tứ hóa phi tinh của cung Mệnh'],
        [995, 'Phương pháp Thái Tuế nhập quẻ'], [997, 'Tham khảo xác định giờ sinh'],
      ]],
    ],
  },
};

export function printedPage(kind, page) {
  const book = BOOKS[kind];
  if (!book || page <= book.offset || page > (book.lastNumberedPage ?? Infinity)) return null;
  return page - book.offset;
}
