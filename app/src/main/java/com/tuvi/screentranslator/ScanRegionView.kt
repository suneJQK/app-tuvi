package com.tuvi.screentranslator

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.util.AttributeSet
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.View
import kotlin.math.abs
import kotlin.math.roundToInt

/**
 * Khung chỉnh vùng quét: kéo để di chuyển, kéo cạnh / góc để đổi kích thước,
 * dùng hai ngón để phóng to / thu nhỏ. Toạ độ lưu theo tỉ lệ 0–1 của màn hình.
 */
class ScanRegionView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
) : View(context, attrs) {

    /** Vùng quét hiện tại, tỉ lệ 0–1 theo kích thước view. */
    val region = RectF(0f, 0f, 1f, 1f)

    var onChanged: (() -> Unit)? = null

    private enum class Drag { NONE, MOVE, L, R, T, B, TL, TR, BL, BR }

    private val density = resources.displayMetrics.density
    private val minFrac = 0.12f
    private var drag = Drag.NONE
    private var lastX = 0f
    private var lastY = 0f

    private val scrim = Paint().apply { color = 0x99000000.toInt() }
    private val border = Paint().apply {
        color = BRAND; style = Paint.Style.STROKE; strokeWidth = 2.5f * density; isAntiAlias = true
    }
    private val grid = Paint().apply {
        color = 0x66FFFFFF; style = Paint.Style.STROKE; strokeWidth = 1f * density
    }
    private val handleFill = Paint().apply { color = Color.WHITE; isAntiAlias = true }
    private val handleStroke = Paint().apply {
        color = BRAND; style = Paint.Style.STROKE; strokeWidth = 2f * density; isAntiAlias = true
    }
    private val labelBg = Paint().apply { color = 0xCC000000.toInt() }
    private val labelText = Paint().apply {
        color = Color.WHITE; textSize = 13f * density; isAntiAlias = true
    }

    private val scaleDetector = ScaleGestureDetector(
        context,
        object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
            override fun onScale(d: ScaleGestureDetector): Boolean {
                val f = d.scaleFactor
                val cx = region.centerX()
                val cy = region.centerY()
                val hw = region.width() * f / 2f
                val hh = region.height() * f / 2f
                region.set(cx - hw, cy - hh, cx + hw, cy + hh)
                clampRegion()
                notifyChanged()
                return true
            }
        },
    )

    /** Đặt vùng quét từ bên ngoài (ví dụ khi mở lại). */
    fun setRegion(r: RectF) {
        region.set(r)
        clampRegion()
        invalidate()
    }

    override fun onDraw(c: Canvas) {
        val w = width.toFloat()
        val h = height.toFloat()
        val l = region.left * w
        val t = region.top * h
        val r = region.right * w
        val b = region.bottom * h

        c.drawRect(0f, 0f, w, t, scrim)
        c.drawRect(0f, b, w, h, scrim)
        c.drawRect(0f, t, l, b, scrim)
        c.drawRect(r, t, w, b, scrim)
        c.drawRect(l, t, r, b, border)

        for (i in 1..2) {
            val x = l + (r - l) * i / 3f
            val y = t + (b - t) * i / 3f
            c.drawLine(x, t, x, b, grid)
            c.drawLine(l, y, r, y, grid)
        }

        val hr = 9f * density
        for ((x, y) in listOf(l to t, r to t, l to b, r to b)) {
            c.drawCircle(x, y, hr, handleFill)
            c.drawCircle(x, y, hr, handleStroke)
        }
        // Tay nắm giữa mỗi cạnh
        val bar = 14f * density
        val mx = (l + r) / 2f
        val my = (t + b) / 2f
        for ((x, y) in listOf(mx to t, mx to b, l to my, r to my)) {
            c.drawRoundRect(x - bar, y - 4f * density, x + bar, y + 4f * density, 4f * density, 4f * density, handleFill)
        }

        val label = scanRegionLabel(region)
        val pad = 8f * density
        val tw = labelText.measureText(label)
        val lx = l + pad
        val ly = t + pad
        c.drawRoundRect(lx, ly, lx + tw + 2 * pad, ly + labelText.textSize + 2 * pad, 8f * density, 8f * density, labelBg)
        c.drawText(label, lx + pad, ly + pad + labelText.textSize * 0.9f, labelText)
    }

    override fun onTouchEvent(e: MotionEvent): Boolean {
        scaleDetector.onTouchEvent(e)
        if (scaleDetector.isInProgress) {
            drag = Drag.NONE
            return true
        }
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                drag = hitTest(e.x, e.y)
                lastX = e.x
                lastY = e.y
            }
            MotionEvent.ACTION_MOVE -> if (drag != Drag.NONE && e.pointerCount == 1) {
                val dx = (e.x - lastX) / width
                val dy = (e.y - lastY) / height
                lastX = e.x
                lastY = e.y
                moveEdges(dx, dy)
                clampRegion()
                notifyChanged()
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> drag = Drag.NONE
        }
        return true
    }

    private fun hitTest(x: Float, y: Float): Drag {
        val w = width.toFloat()
        val h = height.toFloat()
        val l = region.left * w
        val t = region.top * h
        val r = region.right * w
        val b = region.bottom * h
        val corner = 30f * density
        val edge = 22f * density
        val nearL = abs(x - l) < corner
        val nearR = abs(x - r) < corner
        val nearT = abs(y - t) < corner
        val nearB = abs(y - b) < corner
        return when {
            nearL && nearT -> Drag.TL
            nearR && nearT -> Drag.TR
            nearL && nearB -> Drag.BL
            nearR && nearB -> Drag.BR
            abs(y - t) < edge && x in l..r -> Drag.T
            abs(y - b) < edge && x in l..r -> Drag.B
            abs(x - l) < edge && y in t..b -> Drag.L
            abs(x - r) < edge && y in t..b -> Drag.R
            x in l..r && y in t..b -> Drag.MOVE
            else -> Drag.NONE
        }
    }

    private fun moveEdges(dx: Float, dy: Float) {
        var l = region.left
        var t = region.top
        var r = region.right
        var b = region.bottom
        when (drag) {
            Drag.MOVE -> {
                val w = r - l
                val h = b - t
                l = (l + dx).coerceIn(0f, 1f - w)
                t = (t + dy).coerceIn(0f, 1f - h)
                r = l + w
                b = t + h
            }
            Drag.L, Drag.TL, Drag.BL -> l = (l + dx).coerceIn(0f, r - minFrac)
            Drag.R, Drag.TR, Drag.BR -> r = (r + dx).coerceIn(l + minFrac, 1f)
            else -> Unit
        }
        when (drag) {
            Drag.T, Drag.TL, Drag.TR -> t = (t + dy).coerceIn(0f, b - minFrac)
            Drag.B, Drag.BL, Drag.BR -> b = (b + dy).coerceIn(t + minFrac, 1f)
            else -> Unit
        }
        region.set(l, t, r, b)
    }

    /** Giữ vùng nằm trong màn hình và không nhỏ hơn [minFrac]. */
    private fun clampRegion() {
        val w = region.width().coerceIn(minFrac, 1f)
        val h = region.height().coerceIn(minFrac, 1f)
        val l = region.left.coerceIn(0f, 1f - w)
        val t = region.top.coerceIn(0f, 1f - h)
        region.set(l, t, l + w, t + h)
    }

    private fun notifyChanged() {
        invalidate()
        onChanged?.invoke()
    }

    companion object {
        private const val BRAND = 0xFF2563EB.toInt()

        /** Nhãn tỉ lệ, ví dụ “Toàn màn hình” hoặc “62% × 48%”. */
        fun scanRegionLabel(r: RectF?): String {
            if (r == null || (r.left <= 0.001f && r.top <= 0.001f && r.right >= 0.999f && r.bottom >= 0.999f)) {
                return "Toàn màn hình"
            }
            val w = (r.width() * 100).roundToInt()
            val h = (r.height() * 100).roundToInt()
            return "$w% × $h%"
        }
    }
}

/** Khung chỉ vẽ viền vùng quét khi đang dịch; không nhận chạm để không chặn ứng dụng bên dưới. */
class ScanRegionFrame(context: Context) : View(context) {

    private val density = resources.displayMetrics.density
    private val border = android.graphics.Paint().apply {
        color = 0xFF2563EB.toInt()
        style = android.graphics.Paint.Style.STROKE
        strokeWidth = FRAME_DP * density
        isAntiAlias = true
    }
    private val labelBg = android.graphics.Paint().apply { color = 0xCC2563EB.toInt() }
    private val labelText = android.graphics.Paint().apply {
        color = android.graphics.Color.WHITE
        textSize = 11f * density
        isAntiAlias = true
    }

    override fun onDraw(c: Canvas) {
        val half = border.strokeWidth / 2f
        c.drawRect(half, half, width - half, height - half, border)
        val label = "Vùng quét"
        val pad = 4f * density
        val tw = labelText.measureText(label)
        val lx = half
        val ly = half
        c.drawRoundRect(lx, ly, lx + tw + 2 * pad, ly + labelText.textSize + 2 * pad, 4f * density, 4f * density, labelBg)
        c.drawText(label, lx + pad, ly + pad + labelText.textSize * 0.9f, labelText)
    }

    companion object {
        /** Độ dày viền (dp) – cũng là dải được loại khỏi ảnh chụp. */
        const val FRAME_DP = 3f
    }
}
