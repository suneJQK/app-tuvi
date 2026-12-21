package com.tuvi.screentranslator

import android.annotation.SuppressLint
import android.content.Context
import android.content.res.ColorStateList
import android.graphics.drawable.GradientDrawable
import android.util.TypedValue
import android.graphics.PixelFormat
import android.graphics.Rect
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.text.style.RelativeSizeSpan
import android.view.Gravity
import android.view.LayoutInflater
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowManager
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.TextView
import kotlin.math.abs

/**
 * Quản lý mọi cửa sổ nổi vẽ đè lên ứng dụng khác:
 *  - Bong bóng nổi (kéo thả được, chạm để dịch, nhấn giữ để mở cài đặt)
 *  - Lớp phủ bản dịch toàn màn hình (chế độ Lớp phủ)
 *  - Khung phụ đề trực tiếp (chế độ Phụ đề)
 */
class OverlayController(
    private val context: Context,
    private val listener: Listener,
) {
    interface Listener {
        fun onBubbleTap()
        fun onBubbleLongPress()
        fun onOverlayDismissed()
        fun onPauseToggle()
        fun onRefresh()
        fun onCloseRequested()
    }

    private val wm = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private val inflater = LayoutInflater.from(context)
    private val mainHandler = Handler(Looper.getMainLooper())

    private var bubble: View? = null
    private var bubbleParams: WindowManager.LayoutParams? = null
    private var overlay: TranslationOverlayView? = null
    private var panel: View? = null
    private var panelParams: WindowManager.LayoutParams? = null
    private var regionFrame: View? = null
    private var regionRect: Rect? = null

    val isOverlayShown: Boolean get() = overlay != null

    private val windowType: Int
        get() = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

    // ----------------------------------------------------------------------------- Bong bóng

    @SuppressLint("ClickableViewAccessibility")
    fun showBubble() {
        if (bubble != null) return
        val view = inflater.inflate(R.layout.overlay_bubble, null)
        // Kích thước cố định: khi thêm thẳng vào WindowManager, layout_width/height trong XML bị bỏ qua
        val params = WindowManager.LayoutParams(
            dp(BUBBLE_SIZE_DP),
            dp(BUBBLE_SIZE_DP + 2),
            windowType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = dp(8)
            y = context.resources.displayMetrics.heightPixels / 3
        }

        val slop = ViewConfiguration.get(context).scaledTouchSlop
        var downX = 0f
        var downY = 0f
        var startX = 0
        var startY = 0
        var dragging = false
        var longPressed = false
        val longPress = Runnable {
            longPressed = true
            view.performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS)
            listener.onBubbleLongPress()
        }

        view.setOnTouchListener { _, e ->
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    downX = e.rawX; downY = e.rawY
                    startX = params.x; startY = params.y
                    dragging = false; longPressed = false
                    mainHandler.postDelayed(longPress, ViewConfiguration.getLongPressTimeout().toLong())
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = e.rawX - downX
                    val dy = e.rawY - downY
                    if (!dragging && (abs(dx) > slop || abs(dy) > slop)) {
                        dragging = true
                        mainHandler.removeCallbacks(longPress)
                    }
                    if (dragging) {
                        params.x = (startX + dx).toInt()
                        params.y = (startY + dy).toInt()
                        safeUpdate(view, params)
                    }
                }
                MotionEvent.ACTION_UP -> {
                    mainHandler.removeCallbacks(longPress)
                    if (dragging) snapBubbleToEdge(view, params)
                    else if (!longPressed) listener.onBubbleTap()
                }
                MotionEvent.ACTION_CANCEL -> mainHandler.removeCallbacks(longPress)
            }
            true
        }

        wm.addView(view, params)
        bubble = view
        bubbleParams = params
    }

    private fun snapBubbleToEdge(view: View, params: WindowManager.LayoutParams) {
        val screenW = context.resources.displayMetrics.widthPixels
        val center = params.x + view.width / 2
        params.x = if (center < screenW / 2) dp(4) else screenW - view.width - dp(4)
        params.y = params.y.coerceIn(0, context.resources.displayMetrics.heightPixels - view.height)
        safeUpdate(view, params)
    }

    fun setBusy(busy: Boolean) {
        val v = bubble ?: return
        v.findViewById<ProgressBar>(R.id.bubbleProgress).visibility = if (busy) View.VISIBLE else View.GONE
        v.findViewById<ImageView>(R.id.bubbleIcon).alpha = if (busy) 0.4f else 1f
    }

    fun setBubbleVisible(visible: Boolean) {
        bubble?.visibility = if (visible) View.VISIBLE else View.INVISIBLE
    }

    // ----------------------------------------------------------------------- Lớp phủ bản dịch

    /** Kiểu hiển thị hiện tại (cỡ chữ, độ đậm nền, sáng/tối). */
    var style: OverlayStyle = OverlayStyle()
        set(value) {
            field = value
            panel?.let { applyPanelStyle(it) }
        }

    fun showTranslations(blocks: List<TranslatedBlock>) {
        val view = overlay ?: TranslationOverlayView(context) {
            hideTranslations()
            listener.onOverlayDismissed()
        }.also { v ->
            val params = WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.MATCH_PARENT,
                windowType,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                    WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT,
            ).apply {
                gravity = Gravity.TOP or Gravity.START
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    layoutInDisplayCutoutMode =
                        WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    setFitInsetsTypes(0)
                    setFitInsetsSides(0)
                }
            }
            wm.addView(v, params)
            overlay = v
            // Đưa bong bóng lên trên lớp phủ
            bubble?.let { b ->
                bubbleParams?.let { p ->
                    wm.removeViewImmediate(b)
                    wm.addView(b, p)
                }
            }
        }
        view.setBlocks(blocks, style)
    }

    fun hideTranslations() {
        overlay?.let { safeRemove(it) }
        overlay = null
    }

    // ----------------------------------------------------------------------- Khung phụ đề

    @SuppressLint("ClickableViewAccessibility")
    fun showSubtitlePanel() {
        if (panel != null) return
        val view = inflater.inflate(R.layout.overlay_subtitle, null)
        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            windowType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            y = (context.resources.displayMetrics.heightPixels * 0.62f).toInt()
        }

        var downY = 0f
        var startY = 0
        view.findViewById<View>(R.id.panelHeader).setOnTouchListener { _, e ->
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> { downY = e.rawY; startY = params.y }
                MotionEvent.ACTION_MOVE -> {
                    params.y = (startY + (e.rawY - downY)).toInt()
                        .coerceIn(0, context.resources.displayMetrics.heightPixels - view.height)
                    safeUpdate(view, params)
                }
            }
            true
        }
        view.findViewById<ImageButton>(R.id.btnPause).setOnClickListener { listener.onPauseToggle() }
        view.findViewById<ImageButton>(R.id.btnRefresh).setOnClickListener { listener.onRefresh() }
        view.findViewById<ImageButton>(R.id.btnClose).setOnClickListener { listener.onCloseRequested() }

        applyPanelStyle(view)
        wm.addView(view, params)
        panel = view
        panelParams = params
    }

    private fun applyPanelStyle(view: View) {
        val st = style
        val density = context.resources.displayMetrics.density
        view.background = GradientDrawable().apply {
            cornerRadius = 20 * density
            setColor(st.panelBackground)
            setStroke((1 * density).toInt().coerceAtLeast(1), st.cardBorder)
        }
        view.findViewById<TextView>(R.id.panelText)?.apply {
            setTextColor(st.text)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f * st.textScale)
        }
        view.findViewById<TextView>(R.id.panelStatus)?.setTextColor(st.secondaryText)
        val tint = ColorStateList.valueOf(st.secondaryText)
        val btnBg = ColorStateList.valueOf(st.buttonBackground)
        for (id in intArrayOf(R.id.btnRefresh, R.id.btnPause, R.id.btnClose)) {
            view.findViewById<ImageButton>(id)?.let {
                it.imageTintList = tint
                it.backgroundTintList = btnBg
            }
        }
        lastSubtitle?.let { (blocks, showOriginal) -> setSubtitle(blocks, showOriginal) }
    }

    private var lastSubtitle: Pair<List<TranslatedBlock>, Boolean>? = null

    fun hideSubtitlePanel() {
        panel?.let { safeRemove(it) }
        panel = null
        panelParams = null
    }

    fun setSubtitleStatus(text: String) {
        panel?.findViewById<TextView>(R.id.panelStatus)?.text = text
    }

    fun setPaused(paused: Boolean) {
        panel?.findViewById<ImageButton>(R.id.btnPause)?.setImageResource(
            if (paused) R.drawable.ic_play else R.drawable.ic_pause
        )
        panel?.findViewById<View>(R.id.panelLiveDot)?.setBackgroundResource(
            if (paused) R.drawable.dot_off else R.drawable.dot_on
        )
    }

    fun setSubtitle(blocks: List<TranslatedBlock>, showOriginal: Boolean) {
        lastSubtitle = blocks to showOriginal
        val tv = panel?.findViewById<TextView>(R.id.panelText) ?: return
        if (blocks.isEmpty()) {
            tv.text = "Không thấy chữ cần dịch trên màn hình."
            return
        }
        val sb = SpannableStringBuilder()
        blocks.forEachIndexed { i, b ->
            if (i > 0) {
                val g = sb.length
                sb.append("\n\n")
                sb.setSpan(RelativeSizeSpan(0.45f), g, sb.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            }
            sb.append(b.translated)
            if (showOriginal) {
                sb.append("\n")
                val s = sb.length
                sb.append(b.original)
                sb.setSpan(ForegroundColorSpan(style.mutedText), s, sb.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                sb.setSpan(RelativeSizeSpan(0.85f), s, sb.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            }
        }
        tv.text = sb
        panel?.findViewById<ScrollView>(R.id.panelScroll)?.scrollTo(0, 0)
    }

    // ----------------------------------------------------------------------- Tiện ích

    /** Vùng (toạ độ màn hình) của các cửa sổ nổi của app – cần che đi trước khi OCR. */
    fun ownWindowRects(): List<Rect> {
        val out = ArrayList<Rect>(2)
        listOfNotNull(bubble?.takeIf { it.visibility == View.VISIBLE }, panel).forEach { v ->
            if (!v.isAttachedToWindow) return@forEach
            val loc = IntArray(2)
            v.getLocationOnScreen(loc)
            out += Rect(loc[0], loc[1], loc[0] + v.width, loc[1] + v.height)
        }
        // Chỉ loại 4 dải viền của khung vùng quét, phần bên trong vẫn được quét
        regionRect?.takeIf { regionFrame?.isAttachedToWindow == true }?.let { r ->
            val e = dp(ScanRegionFrame.FRAME_DP.toInt().coerceAtLeast(1))
            out += Rect(r.left, r.top, r.right, r.top + e)
            out += Rect(r.left, r.bottom - e, r.right, r.bottom)
            out += Rect(r.left, r.top, r.left + e, r.bottom)
            out += Rect(r.right - e, r.top, r.right, r.bottom)
        }
        return out
    }

    /**
     * Hiện hoặc ẩn khung vùng quét. Khung chỉ vẽ viền và không nhận chạm.
     * [region] = tỉ lệ 0–1 theo màn hình, null = toàn màn hình.
     */
    fun setRegionFrame(show: Boolean, region: android.graphics.RectF?) {
        if (!show) {
            regionFrame?.let { safeRemove(it) }
            regionFrame = null
            regionRect = null
            return
        }
        val dm = context.resources.displayMetrics
        val r = region ?: android.graphics.RectF(0f, 0f, 1f, 1f)
        val rect = Rect(
            (r.left * dm.widthPixels).toInt(),
            (r.top * dm.heightPixels).toInt(),
            (r.right * dm.widthPixels).toInt(),
            (r.bottom * dm.heightPixels).toInt(),
        )
        regionRect = rect
        val params = WindowManager.LayoutParams(
            rect.width(),
            rect.height(),
            windowType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = rect.left
            y = rect.top
        }
        val existing = regionFrame
        if (existing != null) {
            safeUpdate(existing, params)
        } else {
            val v = ScanRegionFrame(context)
            wm.addView(v, params)
            regionFrame = v
        }
    }

    fun onConfigurationChanged() {
        hideTranslations()
        val b = bubble
        val p = bubbleParams
        if (b != null && p != null) snapBubbleToEdge(b, p)
    }

    fun removeAll() {
        hideTranslations()
        hideSubtitlePanel()
        bubble?.let { safeRemove(it) }
        bubble = null
        bubbleParams = null
        regionFrame?.let { safeRemove(it) }
        regionFrame = null
        regionRect = null
    }

    private fun safeUpdate(v: View, p: WindowManager.LayoutParams) {
        try {
            if (v.isAttachedToWindow) wm.updateViewLayout(v, p)
        } catch (_: Throwable) {
        }
    }

    private fun safeRemove(v: View) {
        try {
            wm.removeViewImmediate(v)
        } catch (_: Throwable) {
        }
    }

    private fun dp(v: Int) = (v * context.resources.displayMetrics.density).toInt()

    companion object {
        /** Đường kính bong bóng nổi (dp) – vùng chạm đủ lớn theo khuyến nghị (≥ 48dp). */
        const val BUBBLE_SIZE_DP = 56
    }
}
