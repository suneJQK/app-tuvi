# Đối chiếu cách cục Nam phái

**Kết quả:** Bộ Nam phái trước đây có 57 quy tắc. Đã bổ sung 66 quy tắc, trong đó 62 đã khớp được ít nhất một lá số do ứng dụng lập và 4 mới kiểm tra được cấu trúc trên dữ liệu dựng riêng. Trong tổng số **123 quy tắc**, có **115 cách tự xét được ít nhất một nhánh** và **8 cách chỉ xét được cấu trúc**. Ngoài ra còn **10 trường hợp cần tra thủ công**. Không cộng câu phú, tên khác, mục dẫn lại hay kết quả từ bộ Python cũ vào các con số này.

**Cách xem trên app:** vào **Cách cục → Danh mục cách cục Nam phái → Phạm vi**. Chọn **Cần tra thủ công** hoặc **Chỉ xét cấu trúc** để xem các điểm còn thiếu. Mở từng dòng để đọc lý do và trang nguồn. Tìm `truc la tam han` sẽ ra **Sát Phá Lang**. Danh mục là phạm vi của phần mềm, không phải danh sách các cách của một người.

## 1. Phạm vi và cách đếm

Đối chiếu bản TV34 *Mệnh Lý Thiên Cơ – Tử Vi Nam Phái* đính kèm với [mã kiểm tra tài liệu](../scripts/extract-nam-phai-source.py). Tệp có 1.000 trang, trong đó 995 trang có lớp chữ; chưa OCR các trang PDF 1, 2, 10, 999, 1000. Các số dưới đây là **trang PDF**, lớn hơn trang in 10 trang tại những đoạn đã đối chiếu.

Đã rà 172 mục đánh số trong các phần cách cục của 32 chương sao, sau đó tra thêm những tên nằm trong phần giải nghĩa, luận cung và tam hợp. 31 mục bổ sung là những đoạn được chọn để đối chiếu, không phải cam kết đã lập chỉ mục mọi câu trong sách.

| Tình trạng | Mục đánh số, kể cả dẫn lại | Cách sau khi gộp các mục đó | Bổ sung ngoài 172 mục | Tổng không lặp |
|---|---:|---:|---:|---:|
| Có nhánh tự xét trên lá số app lập | 154 | 90 | 25 | **115** |
| Chỉ xét cấu trúc | 11 | 7 | 1 | **8** |
| Cần tra thủ công | 6 | 5 | 5 | **10** |
| Chỉ dẫn chung, không có cách riêng | 1 | 0 | 0 | 0 |
| **Tổng** | **172** | **102** | **31** | **133** |

- Trong 172 mục có 101 mục chính, 70 mục trùng hoặc liên quan và một chỉ dẫn chung (695 mục 5.3 → Hỏa Tinh, 685). Mục 4.1 trang 549 chứa **hai** cách: Thất Sát triều đấu và Thất Sát ngưỡng đấu. Vì vậy không thể lấy `172 − 57` để tính số cách thiếu.
- Chẳng hạn, Song Lộc giao lưu và Song Lộc triều viên dùng chung điều kiện hai Lộc tại tam phương tứ chính (196, 714, 717, 719, 735). Chỉ tính một kết quả. Tử Phủ triều viên (104), Thiên Phủ triều viên (304) và Phủ Tướng triều viên (342) lại là ba cách khác nhau.
- Những chương chỉ dẫn sang chương khác, như Văn Khúc (631), Hữu Bật (648), Thiên Việt (660), Đà La (677) hay Hóa Quyền (745), không tự sinh thêm quy tắc.

## 2. Mười trường hợp chưa tự xét

Không đưa các trường hợp này vào kết quả khớp. Ưu tiên làm rõ các tiêu chí định lượng và sao lưu trước khi mở rộng.

| Trang PDF | Tên | Còn thiếu hoặc mâu thuẫn |
|---|---|---|
| 105 | Tứ chính đồng lâm | Ghi cả Tử Vi, Thiên Phủ, Thái Dương, Thái Âm cùng vào Mệnh. Không thể an cả bốn cùng cung; không tự đổi thành hội chiếu. |
| 655–656 | Khôi Việt hung xung | Chưa có ngưỡng cho “nhiều” hung sát và danh sách sao hóa giải. |
| 666, 812, 817 | Ly hương tao phối | Cần phân biệt Quan Phủ vòng Bác Sĩ với Quan Phù vòng Thái Tuế, Hình/Sát và lớp lưu niên năm Nhâm ở ví dụ. |
| 714, 726 | Phong vân tế hội | Chưa có tiêu chí cho cả Mệnh và Thân suy yếu. Hạn đến cung Lộc Mã đồng cung chưa đủ. |
| 755 | Khoa tinh sát tấu | Chưa có ngưỡng cho sức hung sát. Không gộp vào Khoa tinh phùng phá ngay bên dưới. |
| 61 | Vũ Tham thủ Thân | Đoạn này chỉ dẫn về phần Mệnh, chưa nêu điều kiện độc lập ngoài Tham Vũ đồng hành (233). |
| 61 | Âm ấn củng Thân | Ghi Thân cư Điền Trạch, không thuộc sáu vị trí an Thân của app. |
| 70 | Song tài giáp nhật nguyệt | Có tên nhưng chưa xác định được cặp tài tinh và vị trí hai bên. |
| 881 | Thái Dương, Liêm Trinh thêm Thiên Hình | Nằm dưới tiêu đề tam hợp, nhưng Nhật và Liêm không ở cùng tam hợp. Chưa rõ phạm vi gặp Hình. |
| 929 | Tả ủng hữu bão | Chưa rõ cần một hay cả hai sao Hồng Loan, Thiên Hỷ ở Phu Thê. Hai sao luôn đối nhau. |

## 3. Tám cấu trúc không nên tính là đã tự xét được

Có phép kiểm tra chặt theo câu chữ, có ca thử dựng riêng, nhưng điều kiện đó xung đột với phép an sao trong [engine](../engine/tuvi_engine/_engine/App.py). Đây là giới hạn **của nhánh đang xét**, không phải khẳng định mọi trường phái đều loại cách này.

| Trang PDF | Tên | Vướng mắc |
|---|---|---|
| 103 | Bách quan triều củng | Nếu buộc đủ lục cát cùng Lộc Mã và Tử Vi miếu thủ Mệnh Sửu/Ngọ/Mùi, không có cặp tháng–giờ nào đưa cả Tả Hữu và Xương Khúc vào tứ chính Mệnh. |
| 105 | Kim dư phù ngự giá | Tác giả lưu ý không thể an Nhật Nguyệt cùng giáp Tử Vi. |
| 233 | Nhật nguyệt giáp Mệnh | Khi Vũ Tham ở Mùi, app an Nhật tại Thân và Nguyệt tại Ngọ, ngược với thứ tự trong đoạn này. Không đảo hai sao để ép khớp. Thế giáp không buộc thứ tự được xét riêng trong Nhật nguyệt giáp tài. |
| 234 | Tài vi tù thù | Liêm Trinh và Vũ Khúc luôn cách nhau bốn cung, không đồng thủ Mệnh. |
| 302 | Liêm Trinh Văn Vũ | Đọc “củng” theo trang 100 thì cả hai Văn tinh phải cùng ở đối cung Dần/Thân. Xương Khúc chỉ đồng cung tại Sửu/Mùi. Trang 101 còn có nghĩa rộng của “củng chiếu”. |
| 584, 618, 633 | Chúng thủy triều đông | Các đoạn nêu Dần–Mão, Mão–Dậu hoặc chỉ Phá Quân với Văn Khúc. Không tự bỏ một Văn tinh khỏi định nghĩa chặt trang 584. |
| 619 | Văn tinh thất vị | Xương Khúc không thể cùng thủ Mệnh Dần/Ngọ/Tuất. Chưa thay “và” bằng “hoặc”. |
| 703, 716, 725 | Lộc suy Mã khốn | Trên bàn gốc, Lộc Tồn và Thiên Mã chỉ có thể đồng cung ở Dần/Thân, Không Kiếp ở Tỵ/Hợi. Cần làm rõ lớp lưu tinh, không ghép sao của hai thời điểm. |

## 4. Những quy tắc đã bổ sung

Dấu **\*** là một trong bốn quy tắc mới chỉ kiểm tra được cấu trúc ở phần 3. Bốn quy tắc còn lại trong phần đó đã có từ trước.

### 40 quy tắc từ các mục đánh số

| Trang PDF chính | Tên cách |
|---|---|
| 103–107 | Bách quan triều củng\*, Tại dã cô quân, Vô đạo chi quân, Quân thần sàng hội, Tử Phủ triều viên, Cực hưởng lý minh, Đế ngộ hung đồ |
| 195–196 | Nhật chiếu lôi môn, Nhật nguyệt phản bối, Nhật nguyệt chiếu bích, Đan trì qua trì |
| 234 | Linh Xương Đà Vũ |
| 302–303 | Liêm Trinh Văn Vũ\*, Quyền tinh triều viên, Sát củng Liêm Trinh, Liêm Trinh lộ thượng mai thi, Sinh bất phùng thời |
| 342, 373 | Phủ Tướng triều viên, Thiên Lương củng nguyệt, Nguyệt lãng thiên môn |
| 409–410, 448 | Quân tử tại dã, Phiếm thủy đào hoa, Cự phùng tứ sát, Kỵ ám đồng Mệnh, Thân, Tật Ách |
| 485, 513, 550, 585 | Lộc Mã bội ấn, Văn Lương chấn kỷ, Sát cư tuyệt địa, Hao cư lộc vị diên đồ khất thực |
| 619–620, 655 | Văn tinh ngộ giáp, Khoa tinh hãm vu hung hương, Thiên Ất củng Mệnh |
| 665–666 | Quyền Sát Hóa Lộc, Dương Đà điệp tính, Dương Đà giáp Kỵ |
| 703, 716–717, 725 | Lộc suy Mã khốn\*, Lộc phùng lưỡng sát, Lộc cư nô bộc, Thiên Mã lạc Không Vong |
| 733, 755 | Quyền Lộc tuần phùng, Khoa tinh phùng phá |

### 26 quy tắc ngoài các mục đánh số

| Trang PDF chính | Tên cách |
|---|---|
| 48–51, 101 | Nhật nguyệt đồng lâm, Xương Khúc đồng cung, Cự Nhật củng chiếu, Tử Phủ giáp Mệnh, Sát Phá Lang |
| 205–206, 223, 233 | Vạn lý vô vân, Nhật nguyệt tương chiếu, Nhật nguyệt tàng huy, Nhật nguyệt Tật Ách, Nhật nguyệt giáp Mệnh\* |
| 344, 372, 484 | Quân thần khánh hội, Nguyệt chiếu hàn đàm, Hình Kỵ giáp ấn |
| 641, 654, 672 | Tả Hữu đồng cung, Phù Bật giáp Mệnh, Khôi Việt giáp Mệnh, Bạch Hổ Tang Môn |
| 702, 709, 715 | Mệnh lý phùng Không, Mệnh lý phùng Kiếp, Thiên Lộc triều viên |
| 781, 804, 881 | Phá Nhạn, Phúc Thọ, Thiên Phủ và Liêm Trinh |
| 929–930, 937 | Nhất minh nhất ám, Bát trạch môn, Dương Đà giáp Không cung |

## 5. Các nhánh dễ bị bỏ sót hoặc xét nhầm

- **Phạm vi cung (100–101):** Mệnh–Tài–Quan là tam hợp; thêm Di mới là tam phương tứ chính. Hai sao giáp phải ở hai cung kề khác nhau. Khi đổi cung làm tâm phải tính lại tam hợp, đối cung và hai cung kề. Cát tinh gia hội thường lấy ít nhất một sao trong nhóm nêu ở từng mục, không mặc nhiên xếp thượng cách.
- **Sao Không (27, 29, 701, 809):** sao Không an nghịch theo giờ trong bộ Không Kiếp được sách gọi là Thiên Không, tương ứng **Địa Không** trên bàn của app. Thiên Không của app an theo năm. Không Vong xét riêng theo Tuần/Triệt; câu phú ở 727 không nhận Tuần thay Triệt.
- **Dữ liệu sinh:** đọc giới tính thật từ `birth.gioi_tinh`, giờ chi từ `birth.gio_sinh` hoặc `gio_sinh_so` (1–12), không dùng giờ xem. Với điều kiện ngày/đêm, quy ước hẹp ngày Thìn–Thân, đêm Tuất–Dần; không tự quyết giờ Mão/Dậu. Vượng độ dùng bảng trong chương sao tương ứng, không thay dữ liệu `dac_tinh` trên lá số.
- **Ngoài Mệnh:** Cơ Lương ở Di khi Mệnh vô chính diệu (156); Nhật nguyệt giáp Vũ Khúc ở Tài (258); Đồng Âm ở Điền có hai nhóm điều kiện riêng cho Điền và Mệnh (270, 297); Tham Xương Tham Khúc xét quanh Tham Lang (409); Hỏa Tham ở Nô Bộc (440) không kéo theo câu phú thủ Mệnh.
- **Không gộp sai dị bản:** Cự Nhật ở Thân là nhánh thứ, không lấy câu phú tại Dần (194, 451). Nhật xuất phù tang ở 191 và 195 chỉ hai vị trí khác nhau. Cự Cơ đồng lâm theo định nghĩa 152, chưa thêm can Kỷ ở 451. Không lấy nhầm tên “Cơ Nguyệt” ở 831 để thay cặp Cơ–Cự ở 853. Lộc cư nô bộc tách nhánh Hóa Lộc (717, 741) và Hóa Khoa (750).
- **Giáp ấn:** phân biệt Tài ấm giáp ấn (483, 485–486), Hình Kỵ giáp ấn (483–484) và Hình tù giáp ấn (303). Trang 485 ghi Thiên Phủ, các đoạn khác ghi Thiên Tướng; không lấy sao ở hai phiên bản ghép thành một. Thân cư Thiên Di không làm một tổ hợp được tính hai lần.
- **Nhập cách và phá cách:** điều kiện bắt buộc “không có sát tinh” loại ngay nhánh đó. Nếu sách mô tả riêng yếu tố phá cách, thẻ giữ tổ hợp và liệt kê sao phá ở đúng phạm vi, chẳng hạn Phủ Tướng triều viên (342) xét cả tứ chính, Nguyệt lãng thiên môn (373) xét sát tinh tại Mệnh. Đã có kiểm tra riêng cho 11 quy tắc, chưa tự xếp mức độ hay xử lý mọi điều kiện hóa giải.
- **Hạn:** Dương Đà điệp tính chỉ xét ví dụ Bính/Mậu ở 665, có đối chiếu năm xem. Chưa mở rộng mô tả đường Mệnh–Di ở 147, các lớp Lưu Xương/Lưu Đà ở 240 hay mọi biến thể lưu sát. Hóa năm sinh không thay bằng phi hóa theo can cung.

## 6. Kiểm chứng và nơi sửa tiếp

- Ví dụ dương lịch **15/08/1990, nam, giờ Ngọ, UTC+7**: trước đây phần Nam phái chỉ có một câu phú độc lập. Nay nhận được **Sát Phá Lang** với Thất Sát ở Tài Bạch (Dậu), Phá Quân ở Mệnh (Sửu), Tham Lang ở Quan Lộc (Tỵ). Lá số 15/08/1991 cùng giờ vẫn có Cơ Nguyệt Đồng Lương và câu phú Cơ Âm Dần Thân.
- **Vì sao có kết quả khác bộ cũ?** Trên chính lá số 1990, Tả Phù ở Tài Bạch (Dậu) và Hữu Bật ở Quan Lộc (Tỵ). Quy tắc số 6 của bộ cũ vẫn báo Tả Hữu đồng cung vì cho phép cả hai chỉ hội chiếu khi Mệnh ở Sửu/Mùi. Phần Nam phái không báo cách này vì trang 641 yêu cầu hai sao **cùng một cung**. Tương tự, quy tắc cũ số 11 tính cả Thiên Di trong Cơ Nguyệt Đồng Lương, còn nhánh tam hợp ở trang 152 chỉ tính Mệnh, Tài và Quan.
- [Kiểm thử engine](../tests/engine.test.mjs) tính lại 50 bộ đầu vào dương lịch qua Pyodide, không điền sẵn sao. Tập mã khớp đúng 115 quy tắc tự xét; kiểm tra từng dòng sao–cung–chi kể cả dấu hiệu phá cách. Ba ví dụ hiếm: 29/11/1966 Ngọ (Lưỡng trùng hoa cái), 29/03/1971 Dần (Quân thần khánh hội), 30/06/1968 Mùi (Lộc cư nô bộc), đều nam.
- Kiểm tra mở rộng riêng trên 8.640 bàn sao rút gọn từ `lap_la_so` (1964–2023 × 12 tháng × 12 giờ, thay đổi ngày và giới tính): gặp 112 mã cách và 14/16 câu phú độc lập. Đợt này chỉ mô phỏng Lưu niên Ngọ năm 2026, không kiểm tra đầy đủ hạn hoặc giao diện. Hai câu phú Liêm Trinh–Xương Khúc và Cơ Nguyệt–hai Lộc ở Tài còn dùng cách đọc rất hẹp. Số lần khớp không chứng minh mọi diễn giải trong sách đều đúng.
- [Kiểm thử điều kiện](../tests/nam-phai.test.mjs) dựng các ca tối thiểu, bỏ lần lượt từng sao bắt buộc của 66 quy tắc mới, đổi cung, giờ, can năm và lớp hạn. [Kiểm thử danh mục](../tests/nam-phai-source.test.mjs) kiểm tra liên kết của 172 mục, tên khác và số lượng. [Kiểm thử giao diện](../tests/ui.test.mjs) thao tác bộ lọc trong DOM.
- [Danh mục quy tắc](../web/js/nam-phai-catalog.js) dùng khóa `trang PDF/số mục`. [Bàn số](../web/js/nam-phai-chart.js), [đối chiếu chung và câu phú](../web/js/nam-phai.js), [chính tinh](../web/js/nam-phai-chinh-tinh.js) và [phụ tinh, hạn](../web/js/nam-phai-phu-tinh.js) không lấy kết quả của bộ cũ làm bằng chứng.
- [Bộ Python cũ](../engine/data/cach_cuc.json) có 51 tên, [20 bộ điều kiện thay thế theo mã](../engine/data/cach_cuc_overrides.json) và [một yếu tố giảm cấp](../engine/data/cach_cuc_modifiers.json). Cả 51 tên đều tra được trong danh mục Nam phái, **không có nghĩa là điều kiện hai bộ giống nhau**. Không sửa cách an sao hoặc gộp hai nguồn. Các thẻ Phủ Tướng, Phù Bật… là cách cục, không còn bị gắn nhãn câu phú chỉ vì mã bắt đầu bằng `phu-`.

Chạy lại từ thư mục dự án với Node 22 theo [README](../README.md):

```sh
npm ci
npm test
npm run build:www
```
