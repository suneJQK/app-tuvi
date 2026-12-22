package com.tuvi.screentranslator

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import android.util.Log
import java.util.Locale

/**
 * Đọc văn bản thành giọng nói bằng bộ chuyển văn bản → giọng nói (TTS) có sẵn trên máy.
 * Giọng đọc, tốc độ và cao độ do người dùng chọn trong phần “Đọc to”.
 */
class SpeechController(context: Context, private val onReady: (() -> Unit)? = null) {

    private var ready = false
    private var pending: (() -> Unit)? = null
    private var tts: TextToSpeech? = TextToSpeech(context.applicationContext) { status ->
        ready = status == TextToSpeech.SUCCESS
        if (ready) {
            pending?.invoke()
            pending = null
            onReady?.invoke()
        } else {
            Log.w(TAG, "TTS init failed: $status")
        }
    }

    val isReady: Boolean get() = ready

    /** Gọi một lần khi đọc xong hoặc bị dừng (dùng để dọn dịch vụ sau khi đọc nốt). */
    var onIdle: (() -> Unit)? = null

    private val mainHandler = Handler(Looper.getMainLooper())
    private val progress = object : UtteranceProgressListener() {
        override fun onStart(utteranceId: String?) = Unit
        override fun onDone(utteranceId: String?) = idle()
        @Deprecated("Deprecated in Java")
        override fun onError(utteranceId: String?) = idle()
        override fun onStop(utteranceId: String?, interrupted: Boolean) = idle()
    }

    init {
        // Sau khi tts đã được tạo; listener nhận sự kiện đọc xong / bị dừng
        tts?.setOnUtteranceProgressListener(progress)
    }

    private fun idle() {
        mainHandler.post {
            val cb = onIdle
            onIdle = null
            cb?.invoke()
        }
    }

    /** Danh sách giọng của máy cho ngôn ngữ [langCode], sắp xếp theo tên để ổn định. */
    fun voicesFor(langCode: String): List<Voice> {
        val engine = tts ?: return emptyList()
        if (!ready) return emptyList()
        val lang = localeFor(langCode).language
        val all = runCatching { engine.voices }.getOrNull().orEmpty()
        return all.filter { it.locale.language == lang }.sortedBy { it.name }
    }

    /**
     * Đọc [text] bằng ngôn ngữ [langCode]. Nếu [voiceName] có giá trị và tồn tại thì dùng giọng đó,
     * ngược lại dùng giọng mặc định của máy. Đọc mới sẽ ngắt đọc cũ.
     */
    fun speak(
        text: String,
        langCode: String,
        voiceName: String?,
        rate: Float,
        pitch: Float,
        onMessage: (String) -> Unit = {},
    ) {
        if (text.isBlank()) return
        if (!ready) {
            pending = { speak(text, langCode, voiceName, rate, pitch, onMessage) }
            return
        }
        val engine = tts ?: return
        val result = engine.setLanguage(localeFor(langCode))
        if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
            onMessage(
                "Máy chưa có giọng đọc cho ${Languages.displayName(langCode)}. " +
                    "Hãy cài thêm trong Cài đặt › Chuyển văn bản thành giọng nói."
            )
            return
        }
        val voice = voiceName?.let { n ->
            voicesFor(langCode).firstOrNull { it.name == n && isInstalled(it) }
        }
        (voice ?: engine.defaultVoice)?.let { engine.setVoice(it) }
        engine.setSpeechRate(rate)
        engine.setPitch(pitch)
        val chunk = text.take(MAX_CHARS)
        Log.i(TAG, "speak lang=$langCode voice=${voice?.name} chars=${chunk.length}")
        engine.speak(chunk, TextToSpeech.QUEUE_FLUSH, null, "u${System.nanoTime()}")
    }

    val isSpeaking: Boolean get() = tts?.isSpeaking == true

    fun stop() {
        pending = null
        tts?.stop()
    }

    fun shutdown() {
        pending = null
        onIdle = null
        tts?.stop()
        tts?.shutdown()
        tts = null
        ready = false
    }

    companion object {
        private const val TAG = "SpeechController"
        private const val MAX_CHARS = 3500

        fun localeFor(code: String): Locale =
            if (code == "zh") Locale.SIMPLIFIED_CHINESE else Locale.forLanguageTag(code)

        /** Câu thử giọng cho từng ngôn ngữ (ngôn ngữ khác dùng câu tiếng Anh). */
        private val samples = mapOf(
            "vi" to "Xin chào, đây là giọng đọc thử của Dịch Màn Hình.",
            "en" to "Hello, this is a voice test from Screen Translator.",
            "zh" to "你好，这是屏幕翻译的语音测试。",
            "ja" to "こんにちは、これは音声のテストです。",
            "ko" to "안녕하세요, 음성 테스트입니다.",
            "fr" to "Bonjour, ceci est un test de voix.",
            "de" to "Hallo, das ist ein Sprachtest.",
            "es" to "Hola, esta es una prueba de voz.",
            "ru" to "Здравствуйте, это проверка голоса.",
            "th" to "สวัสดี นี่คือการทดสอบเสียง",
        )

        fun sampleFor(code: String): String = samples[code] ?: samples.getValue("en")

        /** Tên hiển thị của một giọng, ví dụ “Giọng 2 · VN · chất lượng cao”. */
        fun voiceLabel(index: Int, voice: Voice): String {
            val parts = mutableListOf("Giọng ${index + 1}")
            voice.locale.displayCountry.takeIf { it.isNotBlank() }?.let { parts += it }
            if (voice.quality >= Voice.QUALITY_HIGH) parts += "chất lượng cao"
            if (voice.isNetworkConnectionRequired) parts += "cần Internet"
            if (!isInstalled(voice)) parts += "chưa tải về"
            return parts.joinToString(" · ")
        }

        /** Giọng có thể dùng ngay; giọng “chưa tải về” phải tải trong Cài đặt TTS của máy. */
        fun isInstalled(voice: Voice): Boolean =
            voice.features?.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED) != true
    }
}
