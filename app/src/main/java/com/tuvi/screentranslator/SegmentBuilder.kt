package com.tuvi.screentranslator

import android.graphics.Rect
import com.google.mlkit.vision.text.Text
import kotlin.math.abs
import kotlin.math.max

/** Một đoạn chữ cần dịch (1 dòng hoặc nhiều dòng liền mạch của cùng một câu/đoạn văn). */
data class Segment(
    /** Toạ độ màn hình thật. */
    val rect: Rect,
    val text: String,
    val lineCount: Int,
    /** Chiều cao trung bình 1 dòng chữ gốc (px màn hình) – dùng để chọn cỡ chữ bản dịch. */
    val lineHeight: Float,
)

/**
 * Tách kết quả OCR thành các đoạn có nghĩa.
 *
 * ML Kit hay gom nhiều dòng không liên quan (ví dụ các mục menu, nút bấm xếp chồng) vào cùng
 * một "block". Nếu nối hết lại rồi dịch sẽ ra câu vô nghĩa. Ở đây mỗi dòng được xét riêng và
 * chỉ nối với dòng kế tiếp khi chắc chắn là cùng một câu bị xuống dòng.
 */
object SegmentBuilder {

    private class LineInfo(val box: Rect, val text: String)

    private val SENTENCE_END_LATIN = charArrayOf('.', '!', '?', ':', ';', '…')
    private val SENTENCE_END_CJK = charArrayOf('。', '！', '？', '：', '；', '.', '!', '?', ':', '…')

    /** @param ignoreTopPx bỏ qua chữ nằm trong vùng thanh trạng thái (giờ, biểu tượng hệ thống). */
    fun build(text: Text, script: Script, inv: Float, ignoreTopPx: Int = 0): List<Segment> {
        val cjk = script == Script.CHINESE || script == Script.JAPANESE || script == Script.KOREAN
        val out = ArrayList<Segment>()

        for (block in text.textBlocks) {
            val lines = block.lines.mapNotNull { line ->
                val box = line.boundingBox ?: return@mapNotNull null
                val t = line.text.trim()
                if (!isUsable(t, cjk)) return@mapNotNull null
                val conf = runCatching { line.confidence }.getOrDefault(1f)
                if (conf > 0f && conf < 0.35f) return@mapNotNull null
                val screenBox = scale(box, inv)
                if (screenBox.bottom <= ignoreTopPx) return@mapNotNull null
                LineInfo(screenBox, t)
            }
            if (lines.isEmpty()) continue
            val blockRight = lines.maxOf { it.box.right }

            var current = arrayListOf(lines[0])
            for (i in 1 until lines.size) {
                val next = lines[i]
                if (continues(current.last(), next, blockRight, cjk)) {
                    current.add(next)
                } else {
                    out += toSegment(current, cjk)
                    current = arrayListOf(next)
                }
            }
            out += toSegment(current, cjk)
        }

        // Thứ tự đọc: từ trên xuống, trái sang phải
        val median = out.map { it.lineHeight }.sorted().let { if (it.isEmpty()) 1f else it[it.size / 2] }
        val row = max(1, (median * 0.6f).toInt())
        return out.sortedWith(compareBy({ it.rect.top / row }, { it.rect.left }))
    }

    /** Dòng [next] có phải phần tiếp theo (bị xuống dòng) của dòng [prev] không? */
    private fun continues(prev: LineInfo, next: LineInfo, blockRight: Int, cjk: Boolean): Boolean {
        val h1 = prev.box.height().toFloat()
        val h2 = next.box.height().toFloat()
        val hMax = max(h1, h2)
        if (abs(h1 - h2) > 0.4f * hMax) return false                 // khác cỡ chữ → tiêu đề / nội dung khác
        val gap = next.box.top - prev.box.bottom
        if (gap > 0.9f * hMax || gap < -0.5f * hMax) return false    // cách xa → đoạn khác
        if (next.box.left > prev.box.right || next.box.right < prev.box.left) return false // không thẳng cột
        if (abs(next.box.left - prev.box.left) > 2.5f * hMax) return false

        val p = prev.text
        val n = next.text
        // Dòng trước chạm gần mép phải của khối → chữ bị tràn xuống dòng
        val prevWrapped = prev.box.right >= blockRight - 1.5f * hMax

        return if (cjk) {
            prevWrapped && p.last() !in SENTENCE_END_CJK
        } else {
            val firstNext = n.firstOrNull { it.isLetterOrDigit() } ?: return false
            when {
                p.endsWith("-") -> true                                  // từ bị ngắt bằng gạch nối
                p.last() in SENTENCE_END_LATIN -> false                  // hết câu → tách để dịch từng câu
                firstNext.isLowerCase() -> prevWrapped || p.length > 12  // câu viết tiếp ở dòng dưới
                else -> prevWrapped && p.length >= 20                    // dòng dài bị tràn
            }
        }
    }

    private fun toSegment(lines: List<LineInfo>, cjk: Boolean): Segment {
        val rect = Rect(lines[0].box)
        lines.forEach { rect.union(it.box) }
        val sb = StringBuilder()
        lines.forEachIndexed { i, l ->
            if (i == 0) {
                sb.append(l.text)
            } else if (!cjk && sb.endsWith("-")) {
                sb.setLength(sb.length - 1)
                sb.append(l.text)
            } else {
                if (!cjk) sb.append(' ')
                sb.append(l.text)
            }
        }
        val avgH = lines.map { it.box.height() }.average().toFloat()
        return Segment(rect, sb.toString(), lines.size, avgH)
    }

    /** Loại bỏ nhiễu: số, giờ, ký hiệu, chữ cái lẻ. */
    private fun isUsable(t: String, cjk: Boolean): Boolean {
        val letters = t.count { it.isLetter() }
        if (cjk) return letters >= 1
        if (letters < 2) return false
        if (t.startsWith("http") || t.startsWith("www.")) return false
        return true
    }

    private fun scale(r: Rect, inv: Float) = Rect(
        (r.left * inv).toInt(), (r.top * inv).toInt(),
        (r.right * inv).toInt(), (r.bottom * inv).toInt(),
    )
}
