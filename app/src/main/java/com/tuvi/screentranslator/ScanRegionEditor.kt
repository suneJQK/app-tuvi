package com.tuvi.screentranslator

import android.content.Context
import android.view.ContextThemeWrapper
import android.graphics.PixelFormat
import android.graphics.RectF
import android.os.Build
import android.view.LayoutInflater
import android.view.View
import android.view.WindowManager
import android.widget.Toast
import com.google.android.material.button.MaterialButton

/**
 * Cửa sổ nổi toàn màn hình để chỉnh vùng quét. Hiển thị đè lên mọi ứng dụng (cần quyền hiển thị nổi).
 * Lưu vùng vào [Prefs] khi bấm “Lưu vùng”; bấm “Huỷ” thì bỏ qua thay đổi.
 */
class ScanRegionEditor(
    private val context: Context,
    private val prefs: Prefs,
    private val onClosed: (() -> Unit)? = null,
) {
    private val wm = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager

    /** Gắn theme Material của ứng dụng rõ ràng; thiếu bước này MaterialButton báo lỗi theme trên một số máy. */
    private val themed = ContextThemeWrapper(context, R.style.Theme_ScreenTranslator)
    private var view: View? = null

    val isShowing: Boolean get() = view != null

    fun show() {
        if (view != null) return
        val v = LayoutInflater.from(themed).inflate(R.layout.overlay_scan_region, null)
        val region = v.findViewById<ScanRegionView>(R.id.regionView)
        region.setRegion(prefs.scanRegion ?: RectF(0f, 0f, 1f, 1f))

        v.findViewById<MaterialButton>(R.id.btnRegionFull).setOnClickListener {
            region.setRegion(RectF(0f, 0f, 1f, 1f))
        }
        v.findViewById<MaterialButton>(R.id.btnRegionCancel).setOnClickListener { close() }
        v.findViewById<MaterialButton>(R.id.btnRegionSave).setOnClickListener {
            val r = RectF(region.region)
            val full = r.left <= 0.001f && r.top <= 0.001f && r.right >= 0.999f && r.bottom >= 0.999f
            prefs.scanRegion = if (full) null else r
            Toast.makeText(context, "Đã lưu vùng quét: ${ScanRegionView.scanRegionLabel(prefs.scanRegion)}", Toast.LENGTH_SHORT).show()
            close()
        }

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
        onClosed?.invoke()
    }
}
