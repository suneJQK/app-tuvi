package com.tuvi.screentranslator

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.os.Build
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.util.TypedValue
import android.view.MotionEvent
import android.view.View
import kotlin.math.max

/**
 * Lớp phủ toàn màn hình: vẽ bản dịch đè lên đúng vị trí của chữ gốc.
 * Chạm vào bất kỳ đâu để đóng.
 */
@SuppressLint("ViewConstructor")
class TranslationOverlayView(
    context: Context,
    private val onDismiss: () -> Unit,
) : View(context) {

    private class Item(val rect: RectF, val layout: StaticLayout)

    private val items = ArrayList<Item>()
    private val location = IntArray(2)

    private val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#F01E1E24") }
    private val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#FF4FC3F7")
        style = Paint.Style.STROKE
        strokeWidth = dp(1f)
    }
    private val textPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE }
    private val hintPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textSize = sp(12f)
        textAlign = Paint.Align.CENTER
    }
    private val hintBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#CC000000") }

    private val pad = dp(3f)
    private val radius = dp(4f)
    private val minText = sp(9f)
    private val maxText = sp(22f)

    fun setBlocks(blocks: List<TranslatedBlock>) {
        items.clear()
        for (b in blocks) items += buildItem(b)
        invalidate()
    }

    private fun buildItem(b: TranslatedBlock): Item {
        val r = RectF(b.screenRect)
        r.inset(-pad, -pad)
        val width = max(dp(40f), r.width() - 2 * pad).toInt()
        // Cỡ chữ ban đầu ≈ chiều cao 1 dòng chữ gốc
        var size = ((b.screenRect.height().toFloat() / b.lineCount) * 0.78f).coerceIn(minText, maxText)
        var layout: StaticLayout
        while (true) {
            textPaint.textSize = size
            layout = makeLayout(b.translated, width)
            if (layout.height <= r.height() - 2 * pad || size <= minText) break
            size = max(minText, size - sp(1f))
        }
        // Nếu bản dịch dài hơn khung gốc → nới khung xuống dưới
        val neededH = layout.height + 2 * pad
        if (neededH > r.height()) r.bottom = r.top + neededH
        if (width + 2 * pad > r.width()) r.right = r.left + width + 2 * pad
        return Item(r, layout)
    }

    private fun makeLayout(text: String, width: Int): StaticLayout {
        val paint = TextPaint(textPaint)
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            StaticLayout.Builder.obtain(text, 0, text.length, paint, width)
                .setAlignment(Layout.Alignment.ALIGN_NORMAL)
                .setLineSpacing(0f, 1f)
                .setIncludePad(false)
                .build()
        } else {
            @Suppress("DEPRECATION")
            StaticLayout(text, paint, width, Layout.Alignment.ALIGN_NORMAL, 1f, 0f, false)
        }
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        // Khung bản dịch tính theo toạ độ màn hình → bù vị trí thực của cửa sổ phủ
        getLocationOnScreen(location)
        canvas.save()
        canvas.translate(-location[0].toFloat(), -location[1].toFloat())
        for (item in items) {
            canvas.drawRoundRect(item.rect, radius, radius, bgPaint)
            canvas.drawRoundRect(item.rect, radius, radius, borderPaint)
            canvas.save()
            canvas.translate(item.rect.left + pad, item.rect.top + pad)
            item.layout.draw(canvas)
            canvas.restore()
        }
        canvas.restore()

        val hint = if (items.isEmpty()) "Không tìm thấy chữ cần dịch · chạm để đóng" else "Chạm để đóng bản dịch"
        val hw = hintPaint.measureText(hint) + dp(24f)
        val cx = width / 2f
        val bottom = height - dp(48f)
        canvas.drawRoundRect(
            RectF(cx - hw / 2, bottom - dp(28f), cx + hw / 2, bottom), dp(14f), dp(14f), hintBg
        )
        canvas.drawText(hint, cx, bottom - dp(9f), hintPaint)
    }

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(event: MotionEvent): Boolean {
        if (event.actionMasked == MotionEvent.ACTION_UP) onDismiss()
        return true
    }

    private fun dp(v: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, resources.displayMetrics)
    private fun sp(v: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, v, resources.displayMetrics)
}
