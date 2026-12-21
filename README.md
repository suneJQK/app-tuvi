# app-tuvi – Dịch Màn Hình (Screen Translator cho Android)

Ứng dụng Android dịch **trực tiếp mọi nội dung đang hiển thị trên màn hình điện thoại** (game, truyện tranh,
mạng xã hội, ứng dụng nước ngoài…) bằng chức năng **ghi màn hình / truyền (cast) màn hình** của Android
(`MediaProjection`). Nhận dạng chữ (OCR) và dịch đều chạy **ngay trên máy** bằng Google ML Kit.

## Tính năng

| | |
|---|---|
| 🎥 Thu màn hình | Dùng `MediaProjection` → `VirtualDisplay` → `ImageReader` (cùng cơ chế với ghi/cast màn hình) |
| 🔤 OCR trên máy | ML Kit Text Recognition v2: chữ Latin, Trung, Nhật, Hàn, Devanagari (Hindi) |
| 🌐 Dịch online | Google Dịch (mặc định) – chính xác, hiểu ngữ cảnh; tự chuyển sang dịch ngoại tuyến khi mất mạng |
| 📴 Dịch ngoại tuyến | ML Kit Translate + tự nhận diện ngôn ngữ (Language ID) |
| 🧩 Tách đoạn thông minh | Gom các dòng của cùng một câu, tách riêng mục menu / nút bấm để bản dịch không bị ghép sai nghĩa |
| 🫧 Bong bóng nổi | Kéo thả, chạm để dịch, nhấn giữ để mở cài đặt |
| 🪟 Chế độ **Lớp phủ** | Chạm bong bóng → bản dịch đè lên đúng vị trí chữ gốc, không chồng lấn nhau, cỡ chữ đồng đều. Chạm 1 bản dịch để xem đầy đủ kèm câu gốc, chạm chỗ trống để đóng |
| 💬 Chế độ **Phụ đề trực tiếp** | Tự quét màn hình liên tục (0.5–5 giây/lần), chỉ dịch lại khi nội dung thay đổi, hiện bản dịch trong khung nổi kéo được (tạm dừng / dịch lại / tắt) |
| 🈶 Tự nhận diện hệ chữ | Chế độ "Tự động nhận diện" dò song song chữ Latin / Trung / Nhật / Hàn và chọn bộ OCR phù hợp |
| 🌍 59 ngôn ngữ đích | Hộp chọn ngôn ngữ có tìm kiếm (gõ không dấu, tên tiếng Anh hoặc mã), nhóm "Phổ biến" |
| 🎨 Tuỳ chỉnh hiển thị | Cỡ chữ 80–150%, độ đậm nền 40–100%, nền tối / sáng – có khung xem trước trực tiếp |
| 🔊 Đọc to kết quả | Quét xong tự đọc bản dịch hoặc bản gốc bằng bộ TTS của máy; chọn giọng đọc theo ngôn ngữ, chỉnh tốc độ và cao độ, có nút nghe thử |
| 📖 Chế độ Chỉ đọc | Chạm bong bóng để quét chữ trên màn hình và đọc to bản gốc, không dịch và không cần Internet |
| 🎯 Vùng quét tuỳ chỉnh | Kéo, đổi kích thước cạnh / góc hoặc dùng hai ngón để phóng to / thu nhỏ khung quét; chỉnh từ thẻ “Vùng quét” hoặc nút “Vùng quét” trên thông báo |
| ⚡ Tùy chỉnh nhanh | Bấm giữ bong bóng để đổi chế độ, bật/tắt tự đọc, hiện/ẩn khung vùng quét, chỉnh vùng quét |
| 🔄 Xoay màn hình | Tự đổi kích thước vùng chụp khi xoay ngang/dọc |

Ngôn ngữ đích mặc định: **Tiếng Việt**.

## Cách dùng

1. Cài APK, mở ứng dụng **Dịch Màn Hình**.
2. Chọn ngôn ngữ nguồn (để *Tự động nhận diện* nếu không chắc) và ngôn ngữ đích – gõ tên để tìm nhanh, chọn chế độ hiển thị.
   Tuỳ chỉnh cỡ chữ, độ đậm nền, nền tối/sáng trong mục **Hiển thị bản dịch** (có xem trước).
3. Cấp quyền **Hiển thị trên ứng dụng khác**.
4. Bấm **Bắt đầu dịch màn hình** → khi Android hỏi quyền ghi / truyền màn hình, chọn **Toàn bộ màn hình**.
5. Mở ứng dụng cần dịch và chạm bong bóng nổi.
6. Nên bấm **Cho phép** ở thẻ “Cho phép chạy nền” để ứng dụng không bị hệ thống tạm dừng khi tắt màn hình.
7. Tắt bằng nút **Dừng** trên thông báo, nút ✕ trên khung phụ đề hoặc trong ứng dụng.

> Lần đầu dùng một ngôn ngữ cần Internet để tải gói dịch (~30MB/ngôn ngữ). Có thể bấm
> “Tải trước gói ngôn ngữ” để chuẩn bị sẵn và dùng hoàn toàn ngoại tuyến.

## Tải APK

Mỗi lần push, GitHub Actions (`.github/workflows/android.yml`) tự build file APK debug.
Vào tab **Actions** → chọn lần build mới nhất → tải artifact **ScreenTranslator-debug-apk**.

## Tự build

Yêu cầu JDK 17 + Android SDK (API 34). Mở thư mục bằng Android Studio, hoặc:

```bash
./gradlew assembleDebug
# APK: app/build/outputs/apk/debug/app-debug.apk
```

## Cấu trúc mã nguồn

```
app/src/main/java/com/tuvi/screentranslator/
├── MainActivity.kt            # Màn hình cài đặt, xin quyền overlay + MediaProjection
├── ScreenTranslateService.kt  # Foreground service (type mediaProjection), điều phối chụp → OCR → dịch → hiển thị
├── ScreenCapturer.kt          # VirtualDisplay + ImageReader, chuyển khung hình thành Bitmap
├── TranslatorEngine.kt        # OCR + nhận diện ngôn ngữ + dịch (online/ngoại tuyến), có cache
├── SegmentBuilder.kt          # Tách kết quả OCR thành câu / đoạn có nghĩa
├── OnlineTranslator.kt        # Google Dịch (translate_a/t, gửi nhiều đoạn một lần, nhiều máy chủ dự phòng)
├── OverlayController.kt       # Bong bóng nổi, lớp phủ bản dịch, khung phụ đề
├── TranslationOverlayView.kt  # View vẽ bản dịch đè lên vị trí chữ gốc (tự co giãn cỡ chữ)
├── Languages.kt               # Danh sách ngôn ngữ nguồn/đích (59 ngôn ngữ ML Kit), tìm kiếm không dấu
├── LanguagePicker.kt          # Hộp thoại chọn ngôn ngữ có tìm kiếm
├── OverlayStyle.kt            # Kiểu hiển thị bản dịch (cỡ chữ, độ đậm nền, sáng/tối)
└── Prefs.kt                   # Lưu cài đặt
```

## Yêu cầu

- Android 7.0 (API 24) trở lên. Đã xử lý các yêu cầu mới của Android 10–14
  (foreground service loại `mediaProjection`, đăng ký callback trước khi tạo VirtualDisplay,
  bắt buộc chọn ghi toàn màn hình trên Android 14+).
- Android tự ẩn bong bóng nổi khi đang mở app **Cài đặt** và một số màn hình hệ thống (tính năng bảo mật).
- Ứng dụng có cửa sổ được đánh dấu bảo mật (`FLAG_SECURE`, ví dụ app ngân hàng, Netflix) sẽ hiện màu đen
  khi ghi màn hình nên không dịch được – đây là giới hạn của Android.
