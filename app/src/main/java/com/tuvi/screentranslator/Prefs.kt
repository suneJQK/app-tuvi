package com.tuvi.screentranslator

import android.content.Context
import android.content.SharedPreferences
import android.graphics.RectF

enum class TranslateMode {
    /** Chạm bong bóng → chụp màn hình → phủ bản dịch lên đúng vị trí chữ gốc. */
    OVERLAY,

    /** Liên tục đọc màn hình và hiện bản dịch trong khung phụ đề nổi. */
    SUBTITLE,

    /** Chạm bong bóng → quét chữ trên màn hình và đọc bản gốc to lên, không dịch. */
    READ,
}

class Prefs(context: Context) {
    val sp: SharedPreferences =
        context.applicationContext.getSharedPreferences("settings", Context.MODE_PRIVATE)

    var sourceCode: String?
        get() = sp.getString(KEY_SOURCE, Languages.AUTO).takeUnless { it == Languages.AUTO }
        set(v) = sp.edit().putString(KEY_SOURCE, v ?: Languages.AUTO).apply()

    var targetCode: String
        get() = sp.getString(KEY_TARGET, null) ?: Languages.targets.first().code
        set(v) = sp.edit().putString(KEY_TARGET, v).apply()

    var mode: TranslateMode
        get() = runCatching { TranslateMode.valueOf(sp.getString(KEY_MODE, null)!!) }
            .getOrDefault(TranslateMode.OVERLAY)
        set(v) = sp.edit().putString(KEY_MODE, v.name).apply()

    /** Chu kỳ quét màn hình ở chế độ phụ đề (mili giây). */
    var intervalMs: Long
        get() = sp.getLong(KEY_INTERVAL, 1500L)
        set(v) = sp.edit().putLong(KEY_INTERVAL, v).apply()

    var showOriginal: Boolean
        get() = sp.getBoolean(KEY_SHOW_ORIGINAL, false)
        set(v) = sp.edit().putBoolean(KEY_SHOW_ORIGINAL, v).apply()

    /** Dịch online qua Google Dịch (chính xác hơn), tự quay về dịch ngoại tuyến khi mất mạng. */
    var onlineTranslate: Boolean
        get() = sp.getBoolean(KEY_ONLINE, true)
        set(v) = sp.edit().putBoolean(KEY_ONLINE, v).apply()

    /** Hệ số cỡ chữ bản dịch (0.8 – 1.5). */
    var textScale: Float
        get() = sp.getFloat(KEY_TEXT_SCALE, 1f).coerceIn(0.8f, 1.5f)
        set(v) = sp.edit().putFloat(KEY_TEXT_SCALE, v).apply()

    /** Độ đậm nền khung bản dịch, phần trăm (40 – 100). */
    var bgOpacity: Int
        get() = sp.getInt(KEY_BG_OPACITY, 100).coerceIn(40, 100)
        set(v) = sp.edit().putInt(KEY_BG_OPACITY, v).apply()

    /** Nền sáng (chữ tối) thay vì nền tối (chữ sáng). */
    var lightTheme: Boolean
        get() = sp.getBoolean(KEY_LIGHT_THEME, false)
        set(v) = sp.edit().putBoolean(KEY_LIGHT_THEME, v).apply()

    val overlayStyle: OverlayStyle get() = OverlayStyle(textScale, bgOpacity / 100f, lightTheme)

    /** Tự đọc to kết quả sau mỗi lần quét. */
    var speakEnabled: Boolean
        get() = sp.getBoolean(KEY_SPEAK, false)
        set(v) = sp.edit().putBoolean(KEY_SPEAK, v).apply()

    /** true = đọc bản dịch, false = đọc bản gốc (văn bản nhận diện trên màn hình). */
    var speakTranslated: Boolean
        get() = sp.getBoolean(KEY_SPEAK_TRANSLATED, true)
        set(v) = sp.edit().putBoolean(KEY_SPEAK_TRANSLATED, v).apply()

    /** Tốc độ đọc, phần trăm (50 – 200). */
    var speechRatePct: Int
        get() = sp.getInt(KEY_SPEECH_RATE, 100).coerceIn(50, 200)
        set(v) = sp.edit().putInt(KEY_SPEECH_RATE, v).apply()

    /** Cao độ giọng đọc, phần trăm (50 – 150). */
    var speechPitchPct: Int
        get() = sp.getInt(KEY_SPEECH_PITCH, 100).coerceIn(50, 150)
        set(v) = sp.edit().putInt(KEY_SPEECH_PITCH, v).apply()

    /** Hiện khung vùng quét trên màn hình khi đang dịch. */
    var showScanRegion: Boolean
        get() = sp.getBoolean(KEY_SHOW_REGION, false)
        set(v) = sp.edit().putBoolean(KEY_SHOW_REGION, v).apply()

    /**
     * Vùng quét tuỳ chỉnh, tỉ lệ 0–1 theo kích thước màn hình (left, top, right, bottom).
     * null = quét toàn màn hình.
     */
    var scanRegion: RectF?
        get() = sp.getString(KEY_SCAN_REGION, null)
            ?.split(",")?.mapNotNull { it.toFloatOrNull() }
            ?.takeIf { it.size == 4 }
            ?.let { RectF(it[0], it[1], it[2], it[3]) }
        set(v) {
            val e = sp.edit()
            if (v == null) e.remove(KEY_SCAN_REGION)
            else e.putString(KEY_SCAN_REGION, "${v.left},${v.top},${v.right},${v.bottom}")
            e.apply()
        }

    /** Tên giọng đã chọn cho một ngôn ngữ (null = giọng mặc định của máy). */
    fun voiceFor(langCode: String): String? = sp.getString(KEY_VOICE_PREFIX + langCode, null)

    fun setVoiceFor(langCode: String, voiceName: String?) {
        val e = sp.edit()
        if (voiceName == null) e.remove(KEY_VOICE_PREFIX + langCode)
        else e.putString(KEY_VOICE_PREFIX + langCode, voiceName)
        e.apply()
    }

    fun resetDisplay() {
        sp.edit().remove(KEY_TEXT_SCALE).remove(KEY_BG_OPACITY).remove(KEY_LIGHT_THEME).apply()
    }

    companion object {
        const val KEY_TEXT_SCALE = "text_scale"
        const val KEY_BG_OPACITY = "bg_opacity"
        const val KEY_LIGHT_THEME = "light_theme"
        const val KEY_ONLINE = "online"
        const val KEY_SOURCE = "source"
        const val KEY_TARGET = "target"
        const val KEY_MODE = "mode"
        const val KEY_INTERVAL = "interval"
        const val KEY_SHOW_ORIGINAL = "show_original"

        // Mọi khoá đọc to bắt đầu bằng "speech_" (dịch vụ bỏ qua khi đổi các khoá này)
        const val KEY_SPEAK = "speech_on"
        const val KEY_SPEAK_TRANSLATED = "speech_translated"
        const val KEY_SPEECH_RATE = "speech_rate"
        const val KEY_SPEECH_PITCH = "speech_pitch"
        const val KEY_VOICE_PREFIX = "speech_voice_"
        const val KEY_SCAN_REGION = "scan_region"
        const val KEY_SHOW_REGION = "show_region"
    }
}
