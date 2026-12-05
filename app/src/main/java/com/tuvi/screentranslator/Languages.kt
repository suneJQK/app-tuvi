package com.tuvi.screentranslator

import com.google.mlkit.nl.translate.TranslateLanguage

/** Bộ nhận dạng chữ (OCR) của ML Kit cần dùng cho từng hệ chữ viết. */
enum class Script { LATIN, CHINESE, JAPANESE, KOREAN, DEVANAGARI }

data class SourceLanguage(
    /** Mã ngôn ngữ ML Kit, hoặc null = tự động nhận diện. */
    val code: String?,
    val label: String,
    val script: Script,
)

data class TargetLanguage(val code: String, val label: String)

object Languages {
    const val AUTO = "auto"

    /** Ngôn ngữ nguồn: chỉ gồm các ngôn ngữ mà ML Kit OCR đọc được. */
    val sources: List<SourceLanguage> = listOf(
        SourceLanguage(null, "Tự động nhận diện (chữ Latin)", Script.LATIN),
        SourceLanguage(TranslateLanguage.ENGLISH, "Tiếng Anh", Script.LATIN),
        SourceLanguage(TranslateLanguage.CHINESE, "Tiếng Trung", Script.CHINESE),
        SourceLanguage(TranslateLanguage.JAPANESE, "Tiếng Nhật", Script.JAPANESE),
        SourceLanguage(TranslateLanguage.KOREAN, "Tiếng Hàn", Script.KOREAN),
        SourceLanguage(TranslateLanguage.FRENCH, "Tiếng Pháp", Script.LATIN),
        SourceLanguage(TranslateLanguage.GERMAN, "Tiếng Đức", Script.LATIN),
        SourceLanguage(TranslateLanguage.SPANISH, "Tiếng Tây Ban Nha", Script.LATIN),
        SourceLanguage(TranslateLanguage.PORTUGUESE, "Tiếng Bồ Đào Nha", Script.LATIN),
        SourceLanguage(TranslateLanguage.ITALIAN, "Tiếng Ý", Script.LATIN),
        SourceLanguage(TranslateLanguage.INDONESIAN, "Tiếng Indonesia", Script.LATIN),
        SourceLanguage(TranslateLanguage.MALAY, "Tiếng Mã Lai", Script.LATIN),
        SourceLanguage(TranslateLanguage.TAGALOG, "Tiếng Philippines", Script.LATIN),
        SourceLanguage(TranslateLanguage.TURKISH, "Tiếng Thổ Nhĩ Kỳ", Script.LATIN),
        SourceLanguage(TranslateLanguage.DUTCH, "Tiếng Hà Lan", Script.LATIN),
        SourceLanguage(TranslateLanguage.POLISH, "Tiếng Ba Lan", Script.LATIN),
        SourceLanguage(TranslateLanguage.VIETNAMESE, "Tiếng Việt", Script.LATIN),
        SourceLanguage(TranslateLanguage.HINDI, "Tiếng Hindi", Script.DEVANAGARI),
    )

    val targets: List<TargetLanguage> = listOf(
        TargetLanguage(TranslateLanguage.VIETNAMESE, "Tiếng Việt"),
        TargetLanguage(TranslateLanguage.ENGLISH, "Tiếng Anh"),
        TargetLanguage(TranslateLanguage.CHINESE, "Tiếng Trung"),
        TargetLanguage(TranslateLanguage.JAPANESE, "Tiếng Nhật"),
        TargetLanguage(TranslateLanguage.KOREAN, "Tiếng Hàn"),
        TargetLanguage(TranslateLanguage.THAI, "Tiếng Thái"),
        TargetLanguage(TranslateLanguage.FRENCH, "Tiếng Pháp"),
        TargetLanguage(TranslateLanguage.GERMAN, "Tiếng Đức"),
        TargetLanguage(TranslateLanguage.SPANISH, "Tiếng Tây Ban Nha"),
        TargetLanguage(TranslateLanguage.RUSSIAN, "Tiếng Nga"),
        TargetLanguage(TranslateLanguage.INDONESIAN, "Tiếng Indonesia"),
    )

    fun source(code: String?): SourceLanguage =
        sources.firstOrNull { it.code == code } ?: sources.first()

    fun target(code: String?): TargetLanguage =
        targets.firstOrNull { it.code == code } ?: targets.first()

    /** Tên hiển thị của bất kỳ mã ngôn ngữ ML Kit nào. */
    fun displayName(code: String): String =
        sources.firstOrNull { it.code == code }?.label
            ?: targets.firstOrNull { it.code == code }?.label
            ?: java.util.Locale(code).getDisplayLanguage(java.util.Locale("vi"))
}
