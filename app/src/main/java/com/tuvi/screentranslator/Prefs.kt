package com.tuvi.screentranslator

import android.content.Context
import android.content.SharedPreferences

enum class TranslateMode {
    /** Chạm bong bóng → chụp màn hình → phủ bản dịch lên đúng vị trí chữ gốc. */
    OVERLAY,

    /** Liên tục đọc màn hình và hiện bản dịch trong khung phụ đề nổi. */
    SUBTITLE,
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
    }
}
