# Tử Vi Đẩu Số — App Android (APK)

Ứng dụng lập lá số Tử Vi và luận hạn, chạy **offline** trên điện thoại Android.

- **An sao**: dùng nguyên engine Python của repo
  [suneJQK/luangiaibysun](https://github.com/suneJQK/luangiaibysun) (109 sao, Cách Cục, Đại vận / Tiểu vận / Lưu niên).
  Engine chạy ngay trong ứng dụng qua [Pyodide](https://pyodide.org) (Python WebAssembly), không cần server.
- **Vỏ app**: giao diện HTML/JS trong `web/`, đóng gói bằng [Capacitor](https://capacitorjs.com) thành APK.

## Tính năng

| Tab | Nội dung |
|---|---|
| Lá số | Form nhập (dương/âm lịch, tháng âm nhuận, giờ sinh, giới tính, múi giờ); **bàn số trình bày theo lá số mẫu**: nền giấy sáng, kẻ ô, mỗi cung gồm `Can.Chi · Tên cung (Thân) · ĐV`, sao chính đậm + hai cột sao tốt/hung tô màu ngũ hành, chân ô `ĐV · Tràng sinh · LN`; ô giữa là bảng Họ tên / Năm / Tháng / Ngày / Giờ / Năm xem / Âm dương / Bản mệnh / Cân lương / Chủ mệnh / Chủ thân / Lai nhân cung; chú giải M-V-Đ-B-H và màu ngũ hành ở dưới bàn; mục **Lá số** chỉ hiển thị lá số (bàn số, dải hạn, chú giải); tài liệu an sao nằm ở mục riêng |
| Tạo lá số mới | Nút **＋ Lá số mới** trên thanh trên (và cạnh nút Sửa) — xóa form, mở form trống để lập lá số khác mà không cần tải lại app |
| Vận hạn | **Lịch tháng** chọn ngày hạn (ngày dương + ngày âm + Can Chi, chuyển tháng), chọn **giờ xem**; hạn tại thời điểm đó: Đại vận, Lưu niên Đại vận, Tiểu vận, Lưu niên năm, **Lưu nguyệt**, **Lưu nhật**, **Lưu thời**; bảng **hạn giờ** 12 canh giờ (Can Chi giờ + cung hạn, chạm để đổi giờ), mục **Cách tính hạn** giải thích từng bước Đấu quân → Lưu nguyệt → Lưu nhật → Lưu thời, bảng 10 năm |
| Tài liệu an sao | Mục riêng trong menu ⚙: danh sách 108 sao theo hệ/vòng, tìm kiếm, chạm một sao để xem **nguyên tắc – công thức an sao – ví dụ tính trên chính lá số đang mở – vị trí đang an**. Chạm tên sao trong Danh bạ sao cũng mở thẳng mục này; chạm ô cung trên lá số để xem chi tiết cung |
| Cách cục | Cách Cục khớp lá số kèm bằng chứng dạng nhóm dễ đọc (điều kiện khớp, từng quan hệ cung với mức khớp `x/y sao`, tên sao có dấu), lọc Cách cục / Phá–giảm cấp, luận giải chi tiết gập lại |
| Danh bạ sao | Tất cả sao trên lá số, tìm kiếm, xem sao ở cung nào |
| Hồ sơ | Lưu / mở / xóa lá số đã lập (lưu trên máy) |

Tuổi vận hạn được tính theo năm âm lịch sinh và năm dương lịch xem: năm xem − năm âm sinh + 1. Cùng một ngày sinh nhập âm hoặc dương cho cùng tuổi và vận hạn.

Bàn số có nhãn hạn trên từng cung: ĐV, LNĐV, TV, LN, LNg (lưu nguyệt), LNh (lưu nhật), LT (lưu thời).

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
