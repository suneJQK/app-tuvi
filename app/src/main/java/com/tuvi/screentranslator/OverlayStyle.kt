package com.tuvi.screentranslator

import android.graphics.Color

/** Kiểu hiển thị bản dịch do người dùng chọn: cỡ chữ, độ đậm nền, nền sáng/tối. */
data class OverlayStyle(
    val textScale: Float = 1f,
    /** 0.4 – 1.0 */
    val opacity: Float = 0.95f,
    val light: Boolean = false,
) {
    private fun withAlpha(rgb: Int, alpha: Float): Int =
        Color.argb((alpha.coerceIn(0f, 1f) * 255).toInt(), Color.red(rgb), Color.green(rgb), Color.blue(rgb))

    /** Nền khung bản dịch. */
    val background: Int get() = withAlpha(if (light) 0xFFFFFFFF.toInt() else 0xFF1E293B.toInt(), opacity)
    val text: Int get() = if (light) 0xFF0F172A.toInt() else 0xFFF8FAFC.toInt()
    val border: Int get() = if (light) 0x260F172A else 0x26FFFFFF
    val accent: Int get() = if (light) 0xFF2563EB.toInt() else 0xFF60A5FA.toInt()

    // Thẻ chi tiết & khung phụ đề
    val cardBackground: Int get() = if (light) 0xFAFFFFFF.toInt() else 0xFA0F172A.toInt()
    val panelBackground: Int get() = withAlpha(if (light) 0xFFFFFFFF.toInt() else 0xFF0F172A.toInt(), opacity)
    val cardBorder: Int get() = if (light) 0x1F0F172A else 0x405B8DEF
    val label: Int get() = if (light) 0xFF2563EB.toInt() else 0xFF93C5FD.toInt()
    val secondaryText: Int get() = if (light) 0xFF475569.toInt() else 0xFFCBD5E1.toInt()
    val mutedText: Int get() = if (light) 0xFF64748B.toInt() else 0xFF94A3B8.toInt()
    val divider: Int get() = if (light) 0x1A0F172A else 0x1FFFFFFF
    val buttonBackground: Int get() = if (light) 0x140F172A else 0x1FFFFFFF
}
