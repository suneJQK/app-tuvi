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
import kotlinx.coroutines.tasks.await

/** Một khối chữ trên màn hình kèm bản dịch. [screenRect] tính theo toạ độ màn hình thật. */
data class TranslatedBlock(
    val screenRect: Rect,
    val original: String,
    val translated: String,
    val lineCount: Int,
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
    private val modelManager = RemoteModelManager.getInstance()
    private val languageId = LanguageIdentification.getClient(
        LanguageIdentificationOptions.Builder().setConfidenceThreshold(0.45f).build()
    )

    /** Báo trạng thái (ví dụ "đang tải gói ngôn ngữ") cho giao diện. */
    var onStatus: ((String) -> Unit)? = null

    suspend fun process(
        frame: CapturedFrame,
        source: SourceLanguage,
        targetCode: String,
    ): List<TranslatedBlock> =
        processText(recognize(frame.bitmap, source.script), frame.scale, source, targetCode)

    /** Dịch kết quả OCR đã có sẵn. [scale] = tỉ lệ ảnh OCR so với màn hình thật. */
    suspend fun processText(
        text: Text,
        scale: Float,
        source: SourceLanguage,
        targetCode: String,
    ): List<TranslatedBlock> {
        val inv = 1f / scale
        val joiner = if (source.script == Script.LATIN || source.script == Script.DEVANAGARI) " " else ""

        // Gom các khối chữ hợp lệ
        val raw = text.textBlocks.mapNotNull { block ->
            val box = block.boundingBox ?: return@mapNotNull null
            val content = block.lines.joinToString(joiner) { it.text.trim() }.trim()
            if (content.none { it.isLetter() }) return@mapNotNull null
            val rect = Rect(
                (box.left * inv).toInt(), (box.top * inv).toInt(),
                (box.right * inv).toInt(), (box.bottom * inv).toInt(),
            )
            Triple(rect, content, block.lines.size.coerceAtLeast(1))
        }.sortedWith(compareBy({ it.first.top / 24 }, { it.first.left }))
        if (raw.isEmpty()) return emptyList()

        // Xác định ngôn ngữ nguồn chung của cả màn hình
        val globalSource: String? = source.code ?: detect(raw.joinToString("\n") { it.second })

        val result = ArrayList<TranslatedBlock>(raw.size)
        for ((rect, content, lines) in raw) {
            var src = globalSource
            // Ở chế độ tự động, khối đủ dài được nhận diện riêng (màn hình có thể lẫn nhiều thứ tiếng)
            if (source.code == null && content.length >= 18) {
                detect(content)?.let { src = it }
            }
            val translated = when {
                src == null -> continue
                src == targetCode -> continue // đã là ngôn ngữ đích → bỏ qua
                else -> translate(content, src!!, targetCode) ?: continue
            }
            result += TranslatedBlock(rect, content, translated, lines)
        }
        return result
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

    private fun recognizer(script: Script): TextRecognizer = recognizers.getOrPut(script) {
        when (script) {
            Script.LATIN -> TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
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
    }
}
