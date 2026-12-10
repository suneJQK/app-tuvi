package com.tuvi.screentranslator

import com.google.mlkit.nl.translate.TranslateLanguage
import java.text.Normalizer
import java.util.Locale

/** Bộ nhận dạng chữ (OCR) của ML Kit cần dùng cho từng hệ chữ viết. */
enum class Script {
    /** Tự nhận diện: chạy thử nhiều bộ OCR rồi chọn hệ chữ phù hợp nhất. */
    AUTO,
    LATIN, CHINESE, JAPANESE, KOREAN, DEVANAGARI,
}

data class SourceLanguage(
    /** Mã ngôn ngữ ML Kit, hoặc null = tự động nhận diện. */
    val code: String?,
    val label: String,
    val script: Script,
    /** Dòng phụ hiển thị trong danh sách chọn (tên tiếng Anh / tên bản địa). */
    val hint: String = "",
)

data class TargetLanguage(val code: String, val label: String, val hint: String = "")

object Languages {
    const val AUTO = "auto"

    /** Tên tiếng Việt của toàn bộ 59 ngôn ngữ ML Kit Translate hỗ trợ. */
    private val names: Map<String, String> = linkedMapOf(
        "vi" to "Tiếng Việt",
        "en" to "Tiếng Anh",
        "zh" to "Tiếng Trung",
        "ja" to "Tiếng Nhật",
        "ko" to "Tiếng Hàn",
        "th" to "Tiếng Thái",
        "fr" to "Tiếng Pháp",
        "de" to "Tiếng Đức",
        "es" to "Tiếng Tây Ban Nha",
        "ru" to "Tiếng Nga",
        "id" to "Tiếng Indonesia",
        "pt" to "Tiếng Bồ Đào Nha",
        "it" to "Tiếng Ý",
        "hi" to "Tiếng Hindi",
        "ar" to "Tiếng Ả Rập",
        "ms" to "Tiếng Mã Lai",
        "tl" to "Tiếng Philippines (Tagalog)",
        "tr" to "Tiếng Thổ Nhĩ Kỳ",
        "nl" to "Tiếng Hà Lan",
        "pl" to "Tiếng Ba Lan",
        "uk" to "Tiếng Ukraina",
        "af" to "Tiếng Afrikaans",
        "sq" to "Tiếng Albania",
        "be" to "Tiếng Belarus",
        "bn" to "Tiếng Bengal",
        "bg" to "Tiếng Bulgaria",
        "ca" to "Tiếng Catalan",
        "hr" to "Tiếng Croatia",
        "cs" to "Tiếng Séc",
        "da" to "Tiếng Đan Mạch",
        "eo" to "Tiếng Quốc tế ngữ (Esperanto)",
        "et" to "Tiếng Estonia",
        "fi" to "Tiếng Phần Lan",
        "gl" to "Tiếng Galicia",
        "ka" to "Tiếng Gruzia",
        "el" to "Tiếng Hy Lạp",
        "gu" to "Tiếng Gujarat",
        "ht" to "Tiếng Haiti (Creole)",
        "he" to "Tiếng Do Thái",
        "hu" to "Tiếng Hungary",
        "is" to "Tiếng Iceland",
        "ga" to "Tiếng Ireland",
        "kn" to "Tiếng Kannada",
        "lv" to "Tiếng Latvia",
        "lt" to "Tiếng Litva",
        "mk" to "Tiếng Macedonia",
        "mr" to "Tiếng Marathi",
        "mt" to "Tiếng Malta",
        "no" to "Tiếng Na Uy",
        "fa" to "Tiếng Ba Tư",
        "ro" to "Tiếng Romania",
        "sk" to "Tiếng Slovakia",
        "sl" to "Tiếng Slovenia",
        "sw" to "Tiếng Swahili",
        "sv" to "Tiếng Thụy Điển",
        "ta" to "Tiếng Tamil",
        "te" to "Tiếng Telugu",
        "ur" to "Tiếng Urdu",
        "cy" to "Tiếng Wales",
    )

    /** Hiện ở đầu danh sách. */
    private val popular = listOf("vi", "en", "zh", "ja", "ko", "th", "fr", "de", "es", "ru", "id")

    /** Ngôn ngữ viết bằng chữ Latin mà bộ OCR Latin của ML Kit đọc được. */
    private val latinOcr = setOf(
        "af", "sq", "ca", "hr", "cs", "da", "nl", "en", "eo", "et", "fi", "fr", "gl", "de", "ht",
        "hu", "is", "id", "ga", "it", "lv", "lt", "ms", "mt", "no", "pl", "pt", "ro", "sk", "sl",
        "es", "sw", "sv", "tl", "tr", "vi", "cy",
    )

    private val vi = Locale("vi")

    private fun englishName(code: String): String = when (code) {
        "zh" -> "Chinese · 中文"
        "ja" -> "Japanese · 日本語"
        "ko" -> "Korean · 한국어"
        "tl" -> "Filipino"
        else -> {
            val loc = Locale(code)
            val en = loc.getDisplayLanguage(Locale.ENGLISH)
            val native = loc.getDisplayLanguage(loc)
            if (native.isNotBlank() && !native.equals(en, ignoreCase = true)) "$en · $native" else en
        }
    }

    /** Sắp xếp: nhóm phổ biến trước, còn lại theo bảng chữ cái tiếng Việt. */
    private fun ordered(codes: Collection<String>): List<String> {
        val collator = java.text.Collator.getInstance(vi)
        val top = popular.filter { it in codes }
        val rest = codes.filter { it !in top }.sortedWith { a, b -> collator.compare(names[a], names[b]) }
        return top + rest
    }

    private val supported: Set<String> by lazy {
        val all = runCatching { TranslateLanguage.getAllLanguages().toSet() }.getOrDefault(names.keys)
        names.keys.filter { it in all }.toSet()
    }

    val autoSource = SourceLanguage(
        null, "Tự động nhận diện", Script.AUTO,
        hint = "Latin · 中文 · 日本語 · 한국어",
    )

    /** Ngôn ngữ nguồn: chỉ gồm các ngôn ngữ mà ML Kit OCR đọc được. */
    val sources: List<SourceLanguage> by lazy {
        val ocrCodes = supported.filter { it in latinOcr || it in setOf("zh", "ja", "ko", "hi", "mr") }
        listOf(autoSource) + ordered(ocrCodes).map { code ->
            val script = when (code) {
                "zh" -> Script.CHINESE
                "ja" -> Script.JAPANESE
                "ko" -> Script.KOREAN
                "hi", "mr" -> Script.DEVANAGARI
                else -> Script.LATIN
            }
            SourceLanguage(code, names.getValue(code), script, englishName(code))
        }
    }

    val targets: List<TargetLanguage> by lazy {
        ordered(supported).map { TargetLanguage(it, names.getValue(it), englishName(it)) }
    }

    /** Số ngôn ngữ đầu danh sách thuộc nhóm "phổ biến" (để vẽ tiêu đề nhóm). */
    fun popularCount(codes: List<String?>): Int = codes.takeWhile { it == null || it in popular }.size

    fun source(code: String?): SourceLanguage =
        sources.firstOrNull { it.code == code } ?: sources.first()

    fun target(code: String?): TargetLanguage =
        targets.firstOrNull { it.code == code } ?: targets.first()

    /** Tên hiển thị của bất kỳ mã ngôn ngữ ML Kit nào. */
    fun displayName(code: String): String =
        names[code] ?: Locale(code).getDisplayLanguage(vi)

    /** Chuẩn hoá để tìm kiếm không dấu: "Tiếng Đức" → "tieng duc". */
    fun normalize(s: String): String =
        Normalizer.normalize(s.lowercase(vi), Normalizer.Form.NFD)
            .replace(Regex("\\p{Mn}+"), "")
            .replace('đ', 'd')
}
