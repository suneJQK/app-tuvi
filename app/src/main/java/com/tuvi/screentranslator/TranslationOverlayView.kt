package com.tuvi.screentranslator

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.os.Build
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.text.TextUtils
import android.util.TypedValue
import android.view.MotionEvent
import android.view.View
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

/**
 * Lớp phủ toàn màn hình: vẽ bản dịch đè lên đúng vị trí chữ gốc.
 *
 * - Mỗi bản dịch được đặt sao cho KHÔNG chồng lên khung khác: ưu tiên nằm gọn trong khung chữ gốc
 *   (tự co cỡ chữ), nếu không đủ thì chỉ nới sang phần trống bên phải / bên dưới.
 * - Bản dịch quá dài bị rút gọn "…" – chạm vào để xem đầy đủ kèm câu gốc.
 * - Chạm vào chỗ trống để đóng lớp phủ.
 */
@SuppressLint("ViewConstructor")
class TranslationOverlayView(
    context: Context,
    private val onDismiss: () -> Unit,
) : View(context) {

    private class Item(
        val block: TranslatedBlock,
        val rect: RectF,
        val layout: StaticLayout,
        val truncated: Boolean,
    )

    private var blocks: List<TranslatedBlock> = emptyList()
    private val items = ArrayList<Item>()
    private var dirty = false
    private var selected: Item? = null
    private var detailLayout: StaticLayout? = null
    private var originalLayout: StaticLayout? = null
    private var detailRect = RectF()
    private var copyRect = RectF()
    private val loc = IntArray(2)

    private val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#F21E293B") }
    private val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#26FFFFFF")
        style = Paint.Style.STROKE
        strokeWidth = dp(1f)
    }
    private val selectedBorder = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#FF60A5FA")
        style = Paint.Style.STROKE
        strokeWidth = dp(2f)
    }
    private val textPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#FFF8FAFC") }
    private val morePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#FF60A5FA") }

    // Thẻ chi tiết
    private val cardBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#FA0F172A") }
    private val cardBorder = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#405B8DEF")
        style = Paint.Style.STROKE
        strokeWidth = dp(1f)
    }
    private val dividerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#1FFFFFFF") }
    private val labelPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#FF93C5FD")
        textSize = sp(11f)
        letterSpacing = 0.1f
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    private val copyBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#FF2563EB") }
    private val copyText = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textSize = sp(13f)
        typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        textAlign = Paint.Align.CENTER
    }
    private val shadowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#59000000") }

    private val pad = dp(3f)
    private val gap = dp(2f)
    private val radius = dp(6f)
    private val baseMinText = sp(8.5f)
    private val baseMaxText = sp(20f)
    // Cỡ chữ nhỏ nhất / lớn nhất theo tuỳ chọn "Cỡ chữ" của người dùng
    private val minText get() = baseMinText * ovStyle.textScale
    private val maxText get() = baseMaxText * ovStyle.textScale
    private val step = sp(0.5f)

    private var ovStyle = OverlayStyle()

    private fun applyStyle(st: OverlayStyle) {
        ovStyle = st
        bgPaint.color = st.background
        borderPaint.color = st.border
        selectedBorder.color = st.accent
        textPaint.color = st.text
        morePaint.color = st.accent
        cardBg.color = st.cardBackground
        cardBorder.color = st.cardBorder
        dividerPaint.color = st.divider
        labelPaint.color = st.label
        labelPaint.textSize = sp(11f) * st.textScale.coerceAtMost(1.3f)
        copyText.textSize = sp(13f) * st.textScale.coerceAtMost(1.3f)
    }

    fun setBlocks(newBlocks: List<TranslatedBlock>, newStyle: OverlayStyle = ovStyle) {
        applyStyle(newStyle)
        blocks = newBlocks
        selected = null
        detailLayout = null
        originalLayout = null
        dirty = true
        invalidate()
    }

    // ------------------------------------------------------------------ Bố trí không chồng lấn

    private fun relayout() {
        items.clear()
        getLocationOnScreen(loc)
        val screen = RectF(
            loc[0].toFloat(), loc[1].toFloat(),
            (loc[0] + width).toFloat(), (loc[1] + height).toFloat(),
        )
        val originals = blocks.map { RectF(it.screenRect).apply { inset(-pad, -pad) } }
        // Chiều cao dòng OCR dao động theo chữ (có/không có g, p, y…). Các dòng có cỡ gần với
        // trung vị được coi là cùng cỡ chữ → bản dịch có cỡ chữ đồng đều.
        val median = blocks.map { it.lineHeight }.sorted().let { if (it.isEmpty()) 0f else it[it.size / 2] }
        val placed = ArrayList<RectF>()

        blocks.forEachIndexed { index, b ->
            // Vật cản: các khung đã đặt + khung gốc của các đoạn chưa đặt
            val obstacles = ArrayList<RectF>(placed)
            for (j in index + 1 until originals.size) obstacles += originals[j]

            val base = RectF(originals[index])
            base.intersect(screen)
            val lh = if (median > 0 && b.lineHeight in (median * 0.7f)..(median * 1.35f)) median else b.lineHeight
            val start = (lh * 0.85f * ovStyle.textScale).coerceIn(minText, maxText)

            // Vùng có thể nới: sang phải tới vật cản gần nhất / mép màn hình
            var maxRight = screen.right - gap
            for (o in obstacles) {
                if (o.top < base.bottom && o.bottom > base.top && o.left >= base.right - pad) {
                    maxRight = min(maxRight, o.left - gap)
                }
            }
            val wide = RectF(base).apply { right = max(base.right, maxRight) }
            // ... và xuống dưới tới vật cản gần nhất / mép màn hình
            var maxBottom = screen.bottom - gap
            for (o in obstacles) {
                if (o.left < wide.right && o.right > wide.left && o.top >= base.bottom - pad) {
                    maxBottom = min(maxBottom, o.top - gap)
                }
            }
            val tall = RectF(wide).apply { bottom = max(base.bottom, maxBottom) }
            // Cao thêm tối đa ~40% một dòng (đủ chỗ cho dấu tiếng Việt) nếu bên dưới còn trống
            val roomy = RectF(wide).apply { bottom = min(tall.bottom, base.bottom + lh * 0.4f) }

            // Với mỗi cỡ chữ (từ lớn đến nhỏ) thử: khung gốc → nới ngang → nới ngang + dọc.
            // Chọn cỡ lớn nhất đặt vừa → chữ dễ đọc, các bản dịch có cỡ chữ đồng đều hơn.
            // Giai đoạn 1 chỉ nới ngang (giữ 1 hàng như chữ gốc) với cỡ chữ ≥ 75%;
            // giai đoạn 2 mới cho phép xuống dòng vào khoảng trống bên dưới.
            var result: StaticLayout? = null
            var rect = RectF(base)
            val phases = arrayOf(
                Pair(max(minText, start * 0.75f), arrayOf(base, wide, roomy)),
                Pair(minText, arrayOf(base, wide, tall)),
            )
            search@ for ((floorSize, candidates) in phases) {
                var size = start
                while (size >= floorSize) {
                    for (candidate in candidates) {
                        val lay = layoutAt(b.translated, candidate.width(), candidate.height(), size)
                        if (lay != null) {
                            result = lay
                            rect = RectF(candidate)
                            break@search
                        }
                    }
                    size -= step
                }
            }
            if (result == null) rect = RectF(tall)

            val layout: StaticLayout
            var truncated = false
            if (result != null) {
                layout = result
            } else {
                // 4) Vẫn không đủ chỗ → cỡ nhỏ nhất + rút gọn "…"
                textPaint.textSize = minText
                val lineH = textPaint.fontSpacing
                val maxLines = max(1, floor((rect.height() - 2 * pad) / lineH).toInt())
                layout = makeLayout(b.translated, innerWidth(rect.width()), maxLines)
                truncated = true
            }

            // Thu khung lại cho vừa nội dung (nhưng luôn che hết chữ gốc)
            var textW = 0f
            for (i in 0 until layout.lineCount) textW = max(textW, layout.getLineWidth(i))
            rect.right = max(base.right, min(rect.right, rect.left + ceil(textW) + 2 * pad))
            rect.bottom = max(base.bottom, min(rect.bottom, rect.top + layout.height + 2 * pad))

            placed += rect
            items += Item(b, rect, layout, truncated)
        }
        dirty = false
    }

    /** Dàn chữ ở cỡ [size]; null nếu không vừa khung w×h. */
    private fun layoutAt(text: String, w: Float, h: Float, size: Float): StaticLayout? {
        if (w <= 2 * pad + dp(8f)) return null
        textPaint.textSize = size
        val layout = makeLayout(text, innerWidth(w), Int.MAX_VALUE)
        return if (layout.height <= h - 2 * pad) layout else null
    }

    private fun innerWidth(w: Float) = max(1, (w - 2 * pad).toInt())

    private fun makeLayout(text: CharSequence, width: Int, maxLines: Int, paint: TextPaint = textPaint): StaticLayout {
        val p = TextPaint(paint)
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            StaticLayout.Builder.obtain(text, 0, text.length, p, width)
                .setAlignment(Layout.Alignment.ALIGN_NORMAL)
                .setIncludePad(false)
                .setMaxLines(maxLines)
                .setEllipsize(if (maxLines == Int.MAX_VALUE) null else TextUtils.TruncateAt.END)
                .build()
        } else {
            @Suppress("DEPRECATION")
            StaticLayout(text, p, width, Layout.Alignment.ALIGN_NORMAL, 1f, 0f, false)
        }
    }

    // ------------------------------------------------------------------ Vẽ

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        if (dirty && width > 0) {
            relayout()
            android.util.Log.i("TranslationOverlay", "draw ${width}x$height loc=${loc[0]},${loc[1]} items=${items.size} " +
                items.take(6).joinToString(" | ") { "${it.rect.toShortString()} '${it.block.translated.take(25)}'" })
        }
        getLocationOnScreen(loc)

        canvas.save()
        canvas.translate(-loc[0].toFloat(), -loc[1].toFloat())
        for (item in items) {
            canvas.drawRoundRect(item.rect, radius, radius, bgPaint)
            canvas.drawRoundRect(item.rect, radius, radius, if (item === selected) selectedBorder else borderPaint)
            canvas.save()
            canvas.clipRect(item.rect)
            canvas.translate(item.rect.left + pad, item.rect.top + pad)
            item.layout.draw(canvas)
            canvas.restore()
            if (item.truncated) {
                // chấm xanh nhỏ ở góc: bản dịch bị rút gọn, chạm để xem đầy đủ
                canvas.drawCircle(item.rect.right - dp(3f), item.rect.top + dp(3f), dp(2.5f), morePaint)
            }
        }
        canvas.restore()

        drawDetailCard(canvas)
    }

    private fun drawDetailCard(canvas: Canvas) {
        val item = selected ?: return
        val margin = dp(14f)
        val inner = dp(18f)
        val cardW = width - 2 * margin
        val contentW = (cardW - 2 * inner).toInt()
        val labelH = labelPaint.fontSpacing
        val copyH = dp(40f) * ovStyle.textScale.coerceAtMost(1.3f)
        if (detailLayout == null) {
            val tPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                color = ovStyle.text
                textSize = sp(18f) * ovStyle.textScale
                typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            }
            val oPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                color = ovStyle.secondaryText
                textSize = sp(14.5f) * ovStyle.textScale
            }
            detailLayout = makeLayout(item.block.translated, contentW, 12, tPaint)
            originalLayout = makeLayout(item.block.original, contentW, 6, oPaint)
        }
        val tl = detailLayout ?: return
        val ol = originalLayout ?: return

        val sectionGap = dp(14f)
        val cardH = inner + labelH + dp(6f) + tl.height + sectionGap + dp(1f) + sectionGap +
            labelH + dp(6f) + ol.height + dp(16f) + copyH + inner
        // Đặt thẻ ở nửa màn hình không chứa đoạn được chọn
        val itemCenterY = item.rect.centerY() - loc[1]
        val top = if (itemCenterY > height / 2f) dp(56f) else height - cardH - dp(56f)
        detailRect = RectF(margin, top, margin + cardW, top + cardH)

        // Làm mờ nền phía sau, rồi vẽ bóng đổ + thẻ
        canvas.drawColor(Color.parseColor("#59000000"))
        canvas.drawRoundRect(RectF(detailRect).apply { offset(0f, dp(3f)) }, dp(22f), dp(22f), shadowPaint)
        canvas.drawRoundRect(detailRect, dp(22f), dp(22f), cardBg)
        canvas.drawRoundRect(detailRect, dp(22f), dp(22f), cardBorder)

        val x = detailRect.left + inner
        var y = detailRect.top + inner
        canvas.drawText("BẢN DỊCH", x, y - labelPaint.ascent(), labelPaint)
        y += labelH + dp(6f)
        canvas.save(); canvas.translate(x, y); tl.draw(canvas); canvas.restore()
        y += tl.height + sectionGap
        canvas.drawRect(x, y, detailRect.right - inner, y + dp(1f), dividerPaint)
        y += dp(1f) + sectionGap
        canvas.drawText("VĂN BẢN GỐC", x, y - labelPaint.ascent(), labelPaint)
        y += labelH + dp(6f)
        canvas.save(); canvas.translate(x, y); ol.draw(canvas); canvas.restore()
        y += ol.height + dp(16f)

        // Nút "Sao chép"
        val copyW = copyText.measureText("Sao chép bản dịch") + dp(36f)
        copyRect = RectF(detailRect.right - inner - copyW, y, detailRect.right - inner, y + copyH)
        canvas.drawRoundRect(copyRect, copyH / 2, copyH / 2, copyBg)
        val ty = copyRect.centerY() - (copyText.descent() + copyText.ascent()) / 2
        canvas.drawText("Sao chép bản dịch", copyRect.centerX(), ty, copyText)
    }

    private fun copySelected() {
        val item = selected ?: return
        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
        cm.setPrimaryClip(android.content.ClipData.newPlainText("translation", item.block.translated))
        android.widget.Toast.makeText(context, "Đã sao chép bản dịch", android.widget.Toast.LENGTH_SHORT).show()
    }

    // ------------------------------------------------------------------ Chạm

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(event: MotionEvent): Boolean {
        if (event.actionMasked != MotionEvent.ACTION_UP) return true
        getLocationOnScreen(loc)
        val sx = event.x + loc[0]
        val sy = event.y + loc[1]
        val hit = items.lastOrNull { it.rect.contains(sx, sy) }
        val clear = { selected = null; detailLayout = null; originalLayout = null }
        when {
            selected != null && copyRect.contains(event.x, event.y) -> copySelected()
            selected != null && detailRect.contains(event.x, event.y) -> Unit
            hit != null && hit !== selected -> { clear(); selected = hit }
            selected != null -> clear()
            else -> { onDismiss(); return true }
        }
        invalidate()
        return true
    }

    private fun dp(v: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, resources.displayMetrics)
    private fun sp(v: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, v, resources.displayMetrics)
}
