# Tử Vi Đẩu Số — App Android (APK)

Ứng dụng lập lá số Tử Vi và luận hạn, chạy **offline** trên điện thoại Android.

- **An sao**: dùng nguyên engine Python của repo
  [suneJQK/luangiaibysun](https://github.com/suneJQK/luangiaibysun) (109 sao, Cách Cục, Đại vận / Tiểu vận / Lưu niên).
  Engine chạy ngay trong ứng dụng qua [Pyodide](https://pyodide.org) (Python WebAssembly), không cần server.
- **Vỏ app**: giao diện HTML/JS trong `web/`, đóng gói bằng [Capacitor](https://capacitorjs.com) thành APK.

## Tính năng

| Tab | Nội dung |
|---|---|
| Lá số | Form nhập (dương/âm lịch, tháng âm nhuận, giờ sinh, giới tính, múi giờ); **bàn số trình bày theo lá số mẫu**: nền giấy sáng, kẻ ô, mỗi cung chia 5 khu vực cố định theo đúng thứ tự dòng: **đầu ô** `Can.Chi · Tên cung (Thân) · tuổi ĐV` (có đường kẻ dưới), **dòng nhãn** Tuần/Triệt và các lớp hạn, **khu sao** chính tinh đậm + hai cột sao tốt/hung tô màu ngũ hành, trạng thái sao viết tắt **M/V/Đ/B/H** (Miếu, Vượng, Đắc, Bình, Hãm — tên đầy đủ ở tooltip và chú giải), **dòng `L.hạn`** ghi `T` tháng · `N` ngày · `G` giờ đang rơi vào cung, **chân ô** `ĐV … · Tràng sinh · Tiểu vận`; dòng nhãn và dòng lưu luôn được giữ chỗ nên các mục thông tin không nhảy dòng giữa các ô; ô giữa là bảng Họ tên / Năm / Tháng / Ngày / Giờ / Năm xem / Âm dương / Bản mệnh / Cân lương / Chủ mệnh / Chủ thân / Lai nhân cung; chú giải M-V-Đ-B-H và màu ngũ hành ở dưới bàn; mục **Lá số** chỉ hiển thị lá số (bàn số, dải hạn, chú giải); tài liệu an sao nằm ở mục riêng |
| Tạo lá số mới | Nút **＋ Lá số mới** trên thanh trên (và cạnh nút Sửa) — xóa form, mở form trống để lập lá số khác mà không cần tải lại app |
| Vận hạn | **Lịch tháng** chọn ngày hạn (ngày dương + ngày âm + Can Chi, chuyển tháng), chọn **giờ xem**; hạn tại thời điểm đó: Đại vận, Lưu niên Đại vận, Tiểu vận, Lưu niên năm, **Lưu nguyệt**, **Lưu nhật**, **Lưu thời**; bảng **hạn giờ** 12 canh giờ (Can Chi giờ + cung hạn, chạm để đổi giờ), mục **Cách tính hạn** giải thích từng bước Đấu quân → Lưu nguyệt → Lưu nhật → Lưu thời, bảng 10 năm |
| Tài liệu an sao | Mục riêng trong menu ⚙: danh sách 108 sao theo hệ/vòng, tìm kiếm, chạm một sao để xem **nguyên tắc – công thức an sao – ví dụ tính trên chính lá số đang mở – vị trí đang an**. Chạm tên sao trong Danh bạ sao cũng mở thẳng mục này; chạm ô cung trên lá số để xem chi tiết cung |
| Cách cục | Đối chiếu Nam phái theo lá số, tách câu phú, điều kiện và dấu hiệu phá cách; tra tên khác, trang sách và các cách chưa thể tự xét. Bộ quy tắc Python cũ nằm riêng. |
| Danh bạ sao | Tất cả sao trên lá số, tìm kiếm, xem sao ở cung nào |
| Hồ sơ | Lưu / mở / xóa lá số đã lập (lưu trên máy) |

Tuổi vận hạn được tính theo năm âm lịch sinh và năm dương lịch xem: năm xem − năm âm sinh + 1. Cùng một ngày sinh nhập âm hoặc dương cho cùng tuổi và vận hạn.

Bàn số có nhãn hạn trên từng cung (dòng nhãn ngay dưới tên cung): `ĐV`, `LNĐV`, `T.vận`, `L.năm`, `L.tháng`, `L.ngày`, `L.giờ`; tên đầy đủ nằm ở tooltip, dải **Hạn đang xem** phía trên bàn số dùng cùng bộ nhãn ngắn. Chân ô luôn giữ 3 mục theo thứ tự Đại vận — Tràng sinh — Tiểu vận, không đổi chỗ theo hạn đang xem.

### Lưu thời tự động
Trên từng cung, lá số hiển thị đủ 12 nhãn **LT TÝ** đến **LT HỢI** theo thứ tự Lưu thời của ngày đang xem, không cần chọn giờ. Khi lập hoặc mở hồ sơ, Lưu thời tự chọn canh giờ theo đồng hồ địa phương của thiết bị và tô nổi giờ đó trên lá số. Giờ Tý từ 23:00 đến trước 01:00; mỗi canh tiếp theo kéo dài hai giờ. Ứng dụng cập nhật khi sang canh hoặc quay lại ứng dụng. Giờ này áp dụng cho **ngày đang xem**, kể cả khi chọn ngày khác hôm nay; ngày không tự thay đổi. Múi giờ nhập trong hồ sơ dùng cho dữ liệu sinh, không thay đổi đồng hồ thiết bị. Trong tab Vận hạn có thể chọn giờ thủ công hoặc nhấn **Giờ thiết bị (tự động)** để trở lại chế độ tự động. Lựa chọn giờ và chế độ được lưu cùng lá số gần nhất.

### Các quy ước sao trên lá số
- **Quan Phù** thuộc vòng Thái Tuế; **Quan Phủ** thuộc vòng Lộc Tồn – Bác Sĩ. Đây là hai sao khác nhau, mỗi sao có vị trí và tài liệu an sao riêng; chúng có thể đồng cung.
- Vòng Tràng Sinh được an theo thứ tự Tràng Sinh, Mộc Dục, Quan Đới, Lâm Quan, Đế Vượng, Suy, Bệnh, Tử, Mộ, Tuyệt, Thai, Dưỡng; chiều thuận/nghịch theo âm dương nam nữ.
- Trước tuổi khởi Đại vận, ứng dụng vẫn hiển thị Tiểu vận và Lưu niên năm theo các quy tắc độc lập; Đại vận và bảng 10 năm chưa có thì để trống.

### Lai nhân cung và Cân lượng
- **Lai nhân cung**: tra cung có Can trùng Can năm sinh trong 10 cung từ Dần đến Hợi theo Ngũ Hổ Độn. Tý/Sửu lặp Can Tuất/Hợi nên không chọn lặp. Ô giữa ghi tên cung và Can Chi.
- **Cân lượng**: tra bảng Can Chi năm sinh, tháng âm, ngày âm và giờ sinh; cộng bốn trọng số theo chỉ (10 chỉ = 1 lượng). Tháng nhuận dùng trọng số tháng cùng số. Mục **Cách tính Cân lượng và Lai nhân cung** dưới lá số hiển thị từng thành phần. Bảng tra được chọn: [Tra cứu Tử Vi](https://tracuutuvi.com/cach-tinh-can-luong-chi.html). Quy ước tháng nhuận nêu trên là lựa chọn của ứng dụng. Kết quả mang tính tham khảo và có thể khác giữa các bảng, trường phái.

### Quy tắc Đấu quân, Lưu nguyệt, Lưu nhật, Lưu thời (app tự tính, `engine/app_bridge.py`)
- **Đấu quân năm sinh**: Địa Chi năm sinh (âm) làm tháng Giêng, nghịch đến tháng sinh (âm), rồi thuận đến giờ sinh thì dừng. Các năm sau Đấu quân thuận bàn, mỗi năm một cung.
- **Lưu nguyệt**: tháng Giêng âm tại Đấu quân, các tháng sau thuận bàn, mỗi tháng một cung. Tháng nhuận dùng cùng cung với tháng thường cùng số; ngày âm của tháng nhuận được đếm riêng.
- **Lưu nhật**: mồng 1 âm tại cung Lưu nguyệt, thuận, mỗi ngày một cung đến hết tháng.
- **Lưu thời (hạn giờ)**: tại cung Lưu nhật, thuận; Tý = cung Lưu nhật, mỗi canh giờ một cung. Can giờ theo Ngũ Thử Độn: Giáp/Kỷ → Giáp Tý; Ất/Canh → Bính Tý; Bính/Tân → Mậu Tý; Đinh/Nhâm → Canh Tý; Mậu/Quý → Nhâm Tý, app hiển thị kèm khoảng giờ thực (Tý 23–01 … Hợi 21–23).
- Ví dụ kiểm thử: nam 11/11/1996 giờ Tý (âm 1/10/1996) → Đấu quân Mão → tháng 1 âm 2026 ở Dậu (Phu thê).

Khi nhập âm lịch, chọn **Tháng âm nhuận → Có** nếu ngày sinh thuộc tháng nhuận. Ứng dụng kiểm tra ngày và tháng nhuận theo múi giờ đã chọn. Với tháng sinh nhuận, phép an sao theo tháng sử dụng số tháng âm như tháng thường cùng số (không tự áp dụng các trường phái chia tháng nhuận). Trên lịch tháng, ký hiệu ⁿ đánh dấu ngày thuộc tháng nhuận.

Tháng/ngày âm được đổi từ dương lịch bằng lịch của engine. Số ngày trong tháng âm được xác định bằng cách đổi từng ngày dương.

### Kiểm thử giao diện
`tests/ui.test.mjs` chạy app thật trong DOM (jsdom) với engine Pyodide thật: chuyển tab, lập lá số, chọn giờ xem (Lưu thời), lịch tháng, lưu/mở hồ sơ, tài liệu an sao — nhờ đó bắt được cả lỗi chỉ xuất hiện khi bấm nút.

### Lỗi thường gặp
- **Menu ⚙ bấm không chuyển tab / không vào được Vận hạn để chọn giờ xem** — đã sửa: `navigate()` nhận cả `"van"` và `"view-van"`.
- **`Cannot read properties of null (reading 'tinhLaSo')`** — bấm Lập lá số khi engine Pyodide chưa nạp xong (hoặc nạp lỗi). Bản mới đã chặn lỗi này và hiện thông báo “Engine đang nạp, vui lòng đợi vài giây…”. Nếu trạng thái trên thanh trên cùng là **Lỗi nạp engine** thì nguyên nhân thường là thiếu tệp Pyodide hoặc WebView quá cũ: chạy `npm run build:www` (hoặc `npm run dev`) để đóng gói lại `pyodide/`; Android cần WebView hỗ trợ WebAssembly (Android 7+).

### Chưa có trong APK
Luận giải bằng AI (cần API key và server), kiểm toán dữ liệu, so sánh hai lá số, xuất file. Các phần này nằm trong repo gốc luangiaibysun.

## Cấu trúc

```
engine/            Engine an sao (sao chép từ luangiaibysun, xem engine/SOURCE.md)
  app_bridge.py    Cầu nối: gom pipeline lập lá số + vận hạn thành một hàm (không cần pydantic/FastAPI)
web/               Giao diện (index.html, css, js)
scripts/build-www.mjs   Gom web + engine + runtime Pyodide vào www/
tests/             Kiểm thử engine thật qua Pyodide + kiểm thử render
android/           Android project (Capacitor)
capacitor.config.json
.github/workflows/android-apk.yml   Build APK trên GitHub Actions
```

## Chạy thử trên máy (trình duyệt)

Yêu cầu Node.js 22.22.2 trở lên trong nhánh 22 (hoặc phiên bản được hỗ trợ theo `package.json`).

```bash
npm install
npm run dev        # tự build www/ và tự build lại mỗi khi sửa web/, engine/, scripts/
```

`npm run dev` phục vụ `www/` ở cổng 8098 (đổi bằng `PORT=xxxx npm run dev`), **tự build lại khi có thay đổi** và gửi header `no-store` nên trình duyệt luôn nhận bản mới nhất — dùng cho preview.

Cách khác (build một lần):

```bash
npm run build:www
python3 -m http.server 8080 --directory www
```

## Kiểm thử

```bash
npm test
```

## Build APK

**Cách 1 — GitHub Actions (khuyến nghị):** mỗi lần push, workflow `Build Android APK` chạy `npm test`, đóng gói, rồi build APK debug. Tải file `tuvi-debug-apk` trong tab Actions → artifact.

**Cách 2 — Máy có Android Studio:**

```bash
npm install
npm run android:sync
npm run android:open     # rồi Build > Build APK(s)
```

Build Android cần JDK 21 và Android SDK 35. Yêu cầu Android 7.0 trở lên (`minSdkVersion 24`), vì Pyodide cần WebAssembly và WebView hiện đại.

## Nguồn và giới hạn
- Engine an sao: `suneJQK/luangiaibysun` (commit `ef5d9bd`). Repo `luangiaibysun-clean` không truy cập được khi tích hợp nên dùng repo này.
- Lỗi đã biết của engine gốc và đã xử lý trong `app_bridge.py`: Lưu niên năm trả về cung rỗng (tra cung theo Chi kiểu số). Lưu nguyệt/nhật/thời của engine gốc dùng tiết khí nên không khớp quy tắc trên; app đã thay bằng quy tắc Đấu quân ở trên.
- APK bản debug, chưa ký phát hành (release) và chưa đưa lên Google Play.

### Phi hóa Bắc phái

Trên tab **Lá số**, chọn **Hiện đường phi hóa**. Ứng dụng mặc định hiển thị bốn đường đi ra từ cung đang chọn (hoặc cung Mệnh nếu chưa chọn). Chạm một cung khác để đổi cung xem; chạm lại cung đang chọn để xóa lựa chọn. Bộ lọc **Chiều phi hóa** cho xem đường từ cung đó đi ra, từ các cung khác đi vào, hoặc cả hai; đường đi vào được vẽ nét đứt, tự hóa là vòng cong và chỉ được tính một lần. Chọn một loại Lộc, Quyền, Khoa hoặc Kỵ để giảm chồng chéo. Có thể chủ động chọn **Tất cả 12 cung** nếu muốn xem toàn bộ. Trong lúc bật phi hóa, đường tam hợp/xung chiếu tạm ẩn và được khôi phục khi tắt.

Danh sách chi tiết ghi chiều, sao hóa và cung nhận. Chế độ Truy Lộc/Truy Kỵ cho xem nhóm cung cùng truy và các bước chuyển Kỵ từ cung đang chọn, kể cả điểm khởi năm sinh; niên hóa không có cung phát nên không vẽ mũi tên từ năm sinh trên bàn.

Phi hóa lấy **Can từng cung của lá số gốc**, tìm sao trong bảng và cung sao tọa. Mặc định panel dùng bảng giáo trình (Canh: Thái Dương–Vũ Khúc–Thiên Đồng–Thái Âm). Có thể chọn bảng [Tứ hóa phi tinh](https://tracuutuvi.com/tu-hoa-phi-tinh.html) cũ (Canh: Thái Dương–Vũ Khúc–Thái Âm–Thiên Đồng), theo thứ tự Lộc–Quyền–Khoa–Kỵ. Có các dị bản khác nhau; bảng này **không thay đổi** Tứ hóa năm sinh đã an trên bàn. Trong chế độ truy, niên hóa cũng được tính theo bảng phi hóa đang chọn, nên có thể khác vị trí sao niên hóa có sẵn.

Đường chuyển Kỵ là mô hình tham khảo theo [Lộc chuyển Kỵ](https://tuvivietnam.vn/duong-loc-chuyen-ky-trong-luong-phai/) và [Kỵ chuyển Kỵ](https://tuvivietnam.vn/duong-ky-chuyen-ky-trong-luong-phai/): niên Lộc/Kỵ, Mệnh Lộc/Kỵ, tự Lộc hoặc Truy tương ứng kích hoạt bước chuyển; Truy Lộc phải cùng sao, Truy Kỵ chỉ cần cùng cung. Theo quy ước triển khai, nguồn truy phải khác các cung đã đi qua; dừng khi thiếu truy, cung vừa nhận chuyển Kỵ tự Kỵ, lặp cung hoặc thiếu dữ liệu sao. Các nguồn và lý do dừng được hiển thị; đây không phải lời khẳng định mọi trường phái đều dùng cùng một cách luận.

Chi tiết từng bước Lộc chuyển Kỵ trong ứng dụng ghi căn cứ tại điểm nhận (niên Lộc, Mệnh Lộc, tự Lộc hoặc nguồn Truy cùng sao), nguồn đi kèm và lý do dừng. Quy tắc khởi chuyển/dừng tham khảo **Giáo trình Phi Tinh Lương phái bản nội bộ**, mục 5; Kỵ chuyển Kỵ tham khảo mục 4. Những nhóm cùng truy trên toàn lá số được liệt kê riêng, không mặc nhiên vẽ thành một phần của dòng đang theo. Đây là mô hình được triển khai theo các quy tắc đó; bảng Tứ hóa dùng bảng được chọn trong panel; mặc định dùng bảng giáo trình.

### Khảo sát giáo trình Phi Tinh

Trong panel Phi hóa có thể chọn bảng cũ hoặc bảng ở trang 13 giáo trình. Hai bảng giống nhau trừ Canh: bảng giáo trình dùng Khoa Thiên Đồng, Kỵ Thái Âm. Mặc định dùng bảng giáo trình; lựa chọn ảnh hưởng phi cung, các dòng truy và niên hóa *trong panel*, không sửa sao niên hóa đã an trên bàn.

Panel còn có bảng tổng quan Lộc/Kỵ nhập từng cung (tự hóa tính riêng theo từng cạnh, niên hóa ghi riêng), cặp trục đối cung; chọn Thể–Dụng để khảo sát Lộc/Kỵ trực tiếp và các dấu vết chuyển Kỵ; các cặp Lộc–Kỵ cùng sao; nguồn Quyền đồng sao tại các điểm đã có trên dòng Lộc; và từ khóa tượng ý. Đây là các công cụ khảo sát **chưa phải** bản triển khai đầy đủ Phương viên, xuyến liên Thể–Dụng, Quyền chuyển Kỵ, hợp tham hay phụ lục tượng ý. Chúng không tự tính số Lộc/Kỵ của trục, không tự kích hoạt chuyển Kỵ bằng Quyền và không kết luận cát hung. Cần tiếp tục đối chiếu sơ đồ, các trường hợp và quy tắc trong giáo trình trước khi mở rộng.

Sau khi đối chiếu bản PDF, panel bổ sung danh sách dấu vết từ năm sinh và từng cung cho hai dòng; khi chọn Thể và Dụng, mỗi cung có quyền khởi chuyển (tr. 18–20), hiển thị nơi gặp và trường hợp Dụng Kỵ đến đối cung của Thể. Hai cách phân ngã–tha theo tr. 64 được chọn riêng cho mục hợp tham. Danh mục tượng ý chọn được 12 cung, 4 Hóa (tóm tắt) và 18 tinh diệu (tóm tắt kèm số trang) trong phụ lục. Các mục này là hỗ trợ tra cứu, chưa phải luận giải tự động.

Đồ hình Phương viên trên bản PDF cho biết cần hợp dòng, không đếm chuyển Kỵ như một hóa mới. App hợp nguồn Lộc cùng sao vào đường Lộc đang chuyển Kỵ, phân bổ từng nguồn về điểm dừng và không đếm cạnh Kỵ chuyển như một nguồn riêng. Tự Kỵ tại điểm dừng vẫn tính là nguồn trong Phương viên; cách đếm xuyến liên riêng không cộng tự hóa. Đã đối chiếu hai đồ hình Bruce Lee tr. 149–150: Lộc 6–3–3–1 và Kỵ 3–3–2–2. Tuy nhiên kết quả chưa khớp hai đồ hình JFK tr. 151–152, vì vậy phân bổ vẫn là thử nghiệm, không khẳng định tính đúng cho mọi lá số. Vòng lặp, thiếu dữ liệu và các đường hợp không duy nhất để riêng, không gán điểm dừng. Thống kê trên hai dấu vết Thể–Dụng chưa phải tổng xuyến liên cho mọi cách chọn. Các trường hợp lưỡng đầu, đồng cung tương bách và quyết định song Lộc/song Kỵ cũng chưa tự xét đầy đủ.

### Đọc tài liệu PDF

Vào **Menu → Đọc tài liệu PDF → Danh sách tài liệu**. Có hai cuốn được đóng gói sẵn để đọc ngoại tuyến trong ứng dụng, không cần tự thêm file:

- **Mở Nam phái** — *Mệnh Lý Thiên Cơ – Tử Vi Nam Phái*, 1.000 trang (`web/docs/tu-vi-nam-phai.pdf`). Mục lục có các chương, cung và sao. Trang in 1 là trang PDF 11. Chạm vào liên kết số trang ở **Cách cục**, danh mục, kết quả tìm trong sách hoặc đoạn trích ở **Danh bạ sao** để mở đúng trang gốc.
- **Mở Phi Tinh** — *Giáo trình Phi Tinh Lương phái bản nội bộ*, 162 trang (`web/docs/giao-trinh-phi-tinh.pdf`). Trang in 1 là trang PDF 3. Nút đọc giáo trình ở phần **Phi hóa** luôn mở cuốn này.

Chọn mục lục, nhập số **Trang PDF**, phóng/thu hoặc tìm từ khóa không dấu trong cuốn đang mở. Tìm kiếm dùng lớp chữ, không nhận dạng chữ trong hình. PDF.js và font nằm trong gói ứng dụng, không cần CDN; trình đọc không chạy JavaScript nhúng trong PDF.

Bạn vẫn có thể **Thêm tài liệu PDF** khác (tối đa 30 MB mỗi file) để mở lại hoặc xóa. File tự thêm chỉ lưu trên thiết bị, không tải lên máy chủ và không tự đồng bộ. Hãy giữ bản gốc vì việc xóa dữ liệu ứng dụng/trình duyệt hoặc gỡ ứng dụng có thể xóa thư viện cá nhân. Hai cuốn có sẵn không bị xóa khi xóa tài liệu tự thêm.

### Cách cục và câu phú Nam phái

Tab **Cách cục** đối chiếu lá số với *Mệnh Lý Thiên Cơ – Tử Vi Nam Phái*. Mỗi thẻ ghi nhánh đã khớp, sao và cung thực tế, trang sách và trang PDF. Khi sách nói rõ yếu tố phá cách và app đã kiểm tra được, thẻ ghi riêng các sao đó. Nhánh theo hạn ghi cả năm đang xem. Các sao Hóa lấy từ lá số gốc, không dùng phi hóa theo can cung.

Vào **Cách cục → Danh mục cách cục Nam phái → Phạm vi** để tra theo tên, tên khác hoặc chương sao (gõ không dấu được). Hai kiểu đếm khác nhau:

- **Theo nguồn**: 172 mục đánh số và 31 mục bổ sung. Các chương có thể dẫn lại nhau, một mục có thể nêu nhiều cách.
- **Theo tình trạng**, đã gộp dẫn chiếu: **115** cách có ít nhất một nhánh tự xét trên lá số do app lập, **8** chỉ xét cấu trúc vì có điểm không tương thích với phép an sao hiện tại, **10** cần tra thủ công. Mở mục để xem lý do và văn bản nguồn. Danh mục không phải kết quả của lá số.

Bộ lọc **Câu phú khớp** gồm các câu đi kèm cách và 16 quy tắc câu phú độc lập. **Bộ cũ (tham khảo)** dùng kết quả riêng từ Python, không cộng vào kết quả Nam phái. App chưa bao quát mọi dị bản, điều kiện nhập cách, phá cách và gia giảm. Không thấy kết quả không đồng nghĩa không có cách. Các tên gọi và câu phú phản ánh quan điểm cổ truyền, không phải dự đoán chắc chắn.

Xem [báo cáo đối chiếu cách cục](docs/doi-chieu-cach-cuc-nam-phai.md) để biết 66 quy tắc bổ sung, những cách còn thiếu, quy ước và các ca kiểm thử.

Trong **Danh bạ sao**, chọn **Đọc sao tại cung** để tra các đoạn gốc ứng với vị trí sao trên lá số. Chỉ mục tự động hiện có 268 mục cho 23 sao (14 chính tinh, bốn Hóa, Thiên Mã, Thiên Hình, Thiên Diêu, Hồng Loan và một số cung Thiên Hỷ). Đoạn sách có thể bàn nhiều điều kiện bổ sung không khớp lá số; đây không phải luận giải tự động. Các sao/cung chưa được lập chỉ mục được báo rõ, không lấy nội dung sao khác thay thế. Sách có một số nhầm lẫn ở tiêu đề; app ghi chú tại mục tương ứng.

Trong tab **Cách cục → Tìm trong lớp chữ của tài liệu Nam phái**, có thể tìm từ khóa trên 995/1.000 trang có chữ trích xuất và mở kết quả theo trang. Năm trang không có lớp chữ (PDF 1, 2, 10, 999, 1000) chưa OCR. Kết quả tìm chữ không phải câu phú đã xác minh điều kiện lá số. Bộ đối chiếu câu phú tự động vẫn chỉ là phần chọn lọc, chưa bao phủ toàn bộ cuốn sách. Trích xuất tự động có thể sai chữ, thứ tự hay ranh giới mục; cần kiểm tra bản PDF gốc.

Cả hai **PDF gốc**, lớp chữ và chỉ mục Nam phái đều có trong repository và bản build web/APK. Chỉ chia sẻ ứng dụng hoặc đẩy lên kho công khai khi có quyền phân phối tài liệu. Để tạo lại dữ liệu Nam phái bằng PyMuPDF, chạy `python scripts/extract-nam-phai-source.py web/docs/tu-vi-nam-phai.pdf`; script kiểm tra SHA-256 để tránh dùng nhầm bản sách.
