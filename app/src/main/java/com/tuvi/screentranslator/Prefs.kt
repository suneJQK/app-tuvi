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

    companion object {
        const val KEY_ONLINE = "online"
        const val KEY_SOURCE = "source"
        const val KEY_TARGET = "target"
        const val KEY_MODE = "mode"
        const val KEY_INTERVAL = "interval"
        const val KEY_SHOW_ORIGINAL = "show_original"
    }
}
