package com.tuvi.screentranslator

import android.content.Context
import android.graphics.PixelFormat
import android.os.Build
import android.view.LayoutInflater
import android.view.View
import android.view.WindowManager
import com.google.android.material.button.MaterialButton
import com.google.android.material.button.MaterialButtonToggleGroup
import com.google.android.material.materialswitch.MaterialSwitch

/**
 * Bảng tùy chỉnh nhanh mở bằng cách bấm giữ bong bóng: đổi chế độ, bật/tắt tự đọc,
 * hiện/ẩn khung vùng quét, chỉnh vùng quét hoặc mở cài đặt đầy đủ.
 * Mọi thay đổi ghi thẳng vào [Prefs] nên dịch vụ tự áp dụng.
 */
class QuickPanel(
    private val context: Context,
    private val prefs: Prefs,
    private val callbacks: Callbacks,
) {
    interface Callbacks {
        fun onEditRegion()
        fun onOpenSettings()
        fun onClosed()
    }

    private val wm = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private var view: View? = null

    val isShowing: Boolean get() = view != null

    fun show() {
        if (view != null) return
        val v = LayoutInflater.from(context).inflate(R.layout.overlay_quick_panel, null)

        val modeGroup = v.findViewById<MaterialButtonToggleGroup>(R.id.qpMode)
        val speak = v.findViewById<MaterialSwitch>(R.id.qpSpeak)
        val region = v.findViewById<MaterialSwitch>(R.id.qpRegion)

        fun renderSpeak() {
            val readOnly = prefs.mode == TranslateMode.READ
            speak.isEnabled = !readOnly
            speak.isChecked = readOnly || prefs.speakEnabled
        }

        modeGroup.check(
            when (prefs.mode) {
                TranslateMode.OVERLAY -> R.id.qpModeOverlay
                TranslateMode.SUBTITLE -> R.id.qpModeSubtitle
                TranslateMode.READ -> R.id.qpModeRead
            }
        )
        modeGroup.addOnButtonCheckedListener { _, id, checked ->
            if (!checked) return@addOnButtonCheckedListener
            prefs.mode = when (id) {
                R.id.qpModeSubtitle -> TranslateMode.SUBTITLE
                R.id.qpModeRead -> TranslateMode.READ
                else -> TranslateMode.OVERLAY
            }
            renderSpeak()
        }
        renderSpeak()
        speak.setOnCheckedChangeListener { _, checked ->
            if (prefs.mode != TranslateMode.READ) prefs.speakEnabled = checked
        }

        region.isChecked = prefs.showScanRegion
        region.setOnCheckedChangeListener { _, checked -> prefs.showScanRegion = checked }

        v.findViewById<MaterialButton>(R.id.qpEditRegion).setOnClickListener {
            close()
            callbacks.onEditRegion()
        }
        v.findViewById<MaterialButton>(R.id.qpSettings).setOnClickListener {
            close()
            callbacks.onOpenSettings()
        }
        // Chạm vùng tối bên ngoài bảng để đóng; chạm trong bảng không đóng
        v.findViewById<View>(R.id.qpScrim).setOnClickListener { close() }
        v.findViewById<View>(R.id.qpCard).setOnClickListener { }

        val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }
        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT,
        )
        wm.addView(v, params)
        view = v
    }

    fun close() {
        val v = view ?: return
        view = null
        runCatching { wm.removeView(v) }
        callbacks.onClosed()
    }
}
