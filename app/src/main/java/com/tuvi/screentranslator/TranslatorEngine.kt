package com.tuvi.screentranslator

import android.graphics.Bitmap
import android.graphics.Rect
import android.util.Log
import android.util.LruCache
import com.google.mlkit.common.model.DownloadConditions
import com.google.mlkit.common.model.RemoteModelManager
import com.google.mlkit.nl.languageid.LanguageIdentification
import com.google.mlkit.nl.languageid.LanguageIdentificationOptions
import com.google.mlkit.nl.translate.TranslateLanguage
import com.google.mlkit.nl.translate.TranslateRemoteModel
import com.google.mlkit.nl.translate.Translation
import com.google.mlkit.nl.translate.Translator
import com.google.mlkit.nl.translate.TranslatorOptions
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions
import com.google.mlkit.vision.text.devanagari.DevanagariTextRecognizerOptions
import com.google.mlkit.vision.text.japanese.JapaneseTextRecognizerOptions
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.tasks.await

/** Một khối chữ trên màn hình kèm bản dịch. [screenRect] tính theo toạ độ màn hình thật. */
data class TranslatedBlock(
    val screenRect: Rect,
    val original: String,
    val translated: String,
    val lineCount: Int,
    /** Chiều cao 1 dòng chữ gốc (px màn hình). */
    val lineHeight: Float,
)

/**
 * OCR (ML Kit Text Recognition v2) + nhận diện ngôn ngữ + dịch ngoại tuyến (ML Kit Translate).
 * Mọi xử lý đều chạy trên thiết bị; chỉ cần Internet để tải gói ngôn ngữ lần đầu (~30MB/gói).
 */
class TranslatorEngine {

    private val recognizers = HashMap<Script, TextRecognizer>()
    private val translators = HashMap<String, Translator>()
    private val cache = LruCache<String, String>(800)
    private val readyPairs = HashSet<String>()
    private var lastOfflineNotice = 0L
    private var onlineRetryAt = 0L
    private var onlineFailures = 0
    private val modelManager = RemoteModelManager.getInstance()
    private val languageId = LanguageIdentification.getClient(
        LanguageIdentificationOptions.Builder().setConfidenceThreshold(0.45f).build()
    )

    /** Chiều cao thanh trạng thái (px) – chữ trong vùng này bị bỏ qua. */
    var ignoreTopPx: Int = 0

    /** Báo trạng thái (ví dụ "đang tải gói ngôn ngữ") cho giao diện. */
    var onStatus: ((String) -> Unit)? = null

    suspend fun process(
        frame: CapturedFrame,
        source: SourceLanguage,
        targetCode: String,
        online: Boolean,
    ): List<TranslatedBlock> {
        val (text, script) = recognizeFor(frame.bitmap, source, forceDetect = true)
        return processText(text, frame.scale, source, targetCode, online, script)
    }

    // ------------------------------------------------------------------ Nhận diện hệ chữ

    private var autoScript: Script = Script.LATIN
    private var autoScriptAt = 0L

    /**
     * OCR theo ngôn ngữ nguồn. Ở chế độ Tự động, chạy song song các bộ OCR Latin / Trung / Nhật / Hàn
     * rồi chọn hệ chữ có nhiều ký tự đặc trưng nhất. Kết quả được ghi nhớ ~10 giây
     * (chế độ phụ đề quét liên tục, không cần dò lại mỗi lần) trừ khi [forceDetect].
     */
    suspend fun recognizeFor(bitmap: Bitmap, source: SourceLanguage, forceDetect: Boolean): Pair<Text, Script> {
        if (source.script != Script.AUTO) return recognize(bitmap, source.script) to source.script
        val now = System.currentTimeMillis()
        if (!forceDetect && now - autoScriptAt < AUTO_SCRIPT_TTL) {
            return recognize(bitmap, autoScript) to autoScript
        }
        // Bộ Latin chạy trên ảnh đầy đủ; 3 bộ Trung/Nhật/Hàn chỉ "dò" trên ảnh thu nhỏ 1/2
        // (chữ CJK to, vuông nên vẫn đọc được) → nhanh hơn nhiều so với chạy cả 4 ở độ phân giải đầy đủ.
        val probe = Bitmap.createScaledBitmap(bitmap, maxOf(1, bitmap.width / 2), maxOf(1, bitmap.height / 2), true)
        val (latin, probes) = try {
            coroutineScope {
                val l = async { recognize(bitmap, Script.LATIN) }
                val p = listOf(Script.CHINESE, Script.JAPANESE, Script.KOREAN)
                    .associateWith { sc -> async { runCatching { recognize(probe, sc) }.getOrNull() } }
                l.await() to p.mapValues { it.value.await() }
            }
        } finally {
            probe.recycle()
        }
        val hangul = probes[Script.KOREAN]?.text?.count { it in '\uAC00'..'\uD7A3' || it in '\u1100'..'\u11FF' || it in '\u3130'..'\u318F' } ?: 0
        val kana = probes[Script.JAPANESE]?.text?.count { it in '\u3040'..'\u30FF' } ?: 0
        val han = probes[Script.CHINESE]?.text?.count { it in '\u4E00'..'\u9FFF' || it in '\u3400'..'\u4DBF' } ?: 0
        // Mỗi bộ OCR có thể "đọc nhầm" vài ký tự của hệ chữ khác → chọn hệ chữ có điểm cao nhất
        val scores = mapOf(
            Script.KOREAN to hangul.toFloat(),
            Script.JAPANESE to kana.toFloat(),
            Script.CHINESE to han * 0.8f,
        )
        val best = scores.maxByOrNull { it.value }!!
        val chosen = if (best.value >= MIN_NATIVE) best.key else Script.LATIN
        Log.i(TAG, "auto script: hangul=$hangul kana=$kana han=$han -> $chosen")
        autoScript = chosen
        autoScriptAt = now
        val text = if (chosen == Script.LATIN) latin else recognize(bitmap, chosen)
        return text to chosen
    }

    /** Dịch kết quả OCR đã có sẵn. [scale] = tỉ lệ ảnh OCR so với màn hình thật. */
    suspend fun processText(
        text: Text,
        scale: Float,
        source: SourceLanguage,
        targetCode: String,
        online: Boolean,
        script: Script = source.script,
    ): List<TranslatedBlock> {
        val segments = SegmentBuilder.build(text, script, 1f / scale, ignoreTopPx)
        Log.i(TAG, "OCR: ${text.textBlocks.size} blocks -> ${segments.size} segments: " +
            segments.take(12).joinToString(" | ") { it.text })
        if (segments.isEmpty()) return emptyList()

        val now = System.currentTimeMillis()
        // Sau khi lỗi, tạm nghỉ dịch online một lúc để không làm chậm mỗi lần quét
        if (online && now >= onlineRetryAt) {
            translateOnline(segments, source.code, targetCode)?.let {
                if (onlineFailures > 0) onStatus?.invoke("Đã kết nối lại Google Dịch")
                onlineFailures = 0
                return it
            }
            onlineFailures++
            onlineRetryAt = now + minOf(60_000L, 5_000L * onlineFailures)
            val reason = OnlineTranslator.lastError ?: "lỗi không xác định"
            Log.w(TAG, "online translation failed ($reason) -> offline")
            if (now - lastOfflineNotice > 60_000) {
                lastOfflineNotice = now
                onStatus?.invoke("Không dùng được Google Dịch: $reason. Tạm dịch ngoại tuyến.")
            }
        }
        return translateOffline(segments, source, targetCode)
    }

    private suspend fun translateOnline(
        segments: List<Segment>,
        src: String?,
        tgt: String,
    ): List<TranslatedBlock>? {
        val keyOf = { t: String -> "on|${src ?: "auto"}|$tgt|$t" }
        val missing = segments.map { it.text }.distinct().filter { cache.get(keyOf(it)) == null }
        if (missing.isNotEmpty()) {
            val translated = OnlineTranslator.translate(missing, src, tgt) ?: return null
            missing.forEachIndexed { i, t -> cache.put(keyOf(t), translated[i]) }
            Log.i(TAG, "online: " + missing.zip(translated).take(8).joinToString(" | ") { "${it.first} => ${it.second}" })
        }
        return segments.mapNotNull { seg ->
            val tr = cache.get(keyOf(seg.text)) ?: return@mapNotNull null
            if (tr.isBlank() || sameText(tr, seg.text)) return@mapNotNull null // đã là ngôn ngữ đích
            seg.toBlock(tr)
        }
    }

    private suspend fun translateOffline(
        segments: List<Segment>,
        source: SourceLanguage,
        targetCode: String,
    ): List<TranslatedBlock> {
        // Xác định ngôn ngữ nguồn chung của cả màn hình
        val globalSource: String? = source.code ?: detect(segments.joinToString("\n") { it.text })
        val result = ArrayList<TranslatedBlock>(segments.size)
        for (seg in segments) {
            var src = globalSource
            // Ở chế độ tự động, đoạn đủ dài được nhận diện riêng (màn hình có thể lẫn nhiều thứ tiếng)
            if (source.code == null && seg.text.length >= 18) {
                detect(seg.text)?.let { src = it }
            }
            val s = src ?: continue
            if (s == targetCode) continue
            val translated = translate(seg.text, s, targetCode) ?: continue
            if (sameText(translated, seg.text)) continue
            result += seg.toBlock(translated)
        }
        return result
    }

    private fun Segment.toBlock(translated: String) =
        TranslatedBlock(rect, text, translated, lineCount, lineHeight)

    private fun sameText(a: String, b: String): Boolean {
        val norm = { x: String -> x.lowercase().filter { it.isLetterOrDigit() } }
        return norm(a) == norm(b)
    }

    suspend fun recognize(bitmap: Bitmap, script: Script): Text =
        recognizer(script).process(InputImage.fromBitmap(bitmap, 0)).await()

    /** Trả về mã ngôn ngữ ML Kit Translate hoặc null nếu không xác định / không hỗ trợ. */
    suspend fun detect(text: String): String? = try {
        val tag = languageId.identifyLanguage(text).await()
        if (tag == "und") null else TranslateLanguage.fromLanguageTag(tag)
    } catch (t: Throwable) {
        null
    }

    suspend fun translate(text: String, src: String, tgt: String): String? {
        val key = "$src|$tgt|$text"
        cache.get(key)?.let { return it }
        return try {
            ensureModels(src, tgt)
            val out = translator(src, tgt).translate(text).await()
            cache.put(key, out)
            out
        } catch (t: Throwable) {
            Log.w(TAG, "translate failed", t)
            null
        }
    }

    suspend fun isModelDownloaded(lang: String): Boolean = try {
        modelManager.isModelDownloaded(TranslateRemoteModel.Builder(lang).build()).await()
    } catch (t: Throwable) {
        false
    }

    /** Tải gói ngôn ngữ cho cặp (nguồn, đích) nếu chưa có. */
    suspend fun ensureModels(src: String, tgt: String) {
        if ("$src|$tgt" in readyPairs) return
        val missing = listOf(src, tgt).filter { it != TranslateLanguage.ENGLISH && !isModelDownloaded(it) }
        if (missing.isNotEmpty()) {
            onStatus?.invoke(
                "Đang tải gói ngôn ngữ: " + missing.joinToString { Languages.displayName(it) } + "…"
            )
        }
        translator(src, tgt).downloadModelIfNeeded(DownloadConditions.Builder().build()).await()
        if (missing.isNotEmpty()) onStatus?.invoke("Đã tải xong gói ngôn ngữ")
        readyPairs += "$src|$tgt"
    }

    fun close() {
        recognizers.values.forEach { it.close() }
        translators.values.forEach { it.close() }
        recognizers.clear()
        translators.clear()
        languageId.close()
    }

    private fun recognizer(script: Script): TextRecognizer = recognizers.getOrPut(if (script == Script.AUTO) Script.LATIN else script) {
        when (script) {
            Script.LATIN, Script.AUTO -> TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
            Script.CHINESE -> TextRecognition.getClient(ChineseTextRecognizerOptions.Builder().build())
            Script.JAPANESE -> TextRecognition.getClient(JapaneseTextRecognizerOptions.Builder().build())
            Script.KOREAN -> TextRecognition.getClient(KoreanTextRecognizerOptions.Builder().build())
            Script.DEVANAGARI -> TextRecognition.getClient(DevanagariTextRecognizerOptions.Builder().build())
        }
    }

    private fun translator(src: String, tgt: String): Translator = translators.getOrPut("$src|$tgt") {
        Translation.getClient(
            TranslatorOptions.Builder().setSourceLanguage(src).setTargetLanguage(tgt).build()
        )
    }

    companion object {
        private const val TAG = "TranslatorEngine"
        private const val AUTO_SCRIPT_TTL = 10_000L
        private const val MIN_NATIVE = 3
    }
}
