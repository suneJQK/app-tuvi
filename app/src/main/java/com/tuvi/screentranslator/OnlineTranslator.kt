package com.tuvi.screentranslator

import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import org.json.JSONArray
import java.io.IOException
import java.net.HttpURLConnection
import java.net.SocketTimeoutException
import java.net.URL
import java.net.URLEncoder
import java.net.UnknownHostException
import javax.net.ssl.SSLException

/**
 * Dịch online qua Google Dịch – chất lượng tốt hơn nhiều so với mô hình ngoại tuyến,
 * hiểu ngữ cảnh và tự nhận diện ngôn ngữ nguồn.
 *
 * Dùng điểm truy cập `translate_a/t`: mỗi đoạn là một tham số `q` riêng, nên nhiều đoạn
 * được dịch trong MỘT yêu cầu mà thứ tự luôn khớp. (Điểm cũ `translate_a/single` hiện hay
 * bị Google chặn bằng trang "Sorry…", chỉ còn dùng làm phương án cuối.)
 * Có nhiều máy chủ dự phòng; máy chủ chạy được gần nhất sẽ được thử trước ở lần sau.
 */
object OnlineTranslator {
    private const val TAG = "OnlineTranslator"
    private const val MAX_CHARS = 4000
    private const val MAX_ITEMS = 100
    private const val UA =
        "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36"

    private class Endpoint(val name: String, val baseUrl: String?)

    private val endpoints = listOf(
        Endpoint("googleapis-gtx", "https://translate.googleapis.com/translate_a/t?client=gtx"),
        Endpoint("googleapis-ext", "https://translate.googleapis.com/translate_a/t?client=dict-chrome-ex"),
        Endpoint("clients5-ext", "https://clients5.google.com/translate_a/t?client=dict-chrome-ex"),
        Endpoint("legacy-single", null),
    )

    @Volatile private var preferred = 0

    /** Lý do lỗi gần nhất (tiếng Việt, để hiện cho người dùng). */
    @Volatile var lastError: String? = null
        private set

    private class HttpError(val code: Int, val blocked: Boolean) : IOException("HTTP $code")

    /** Trả về danh sách bản dịch cùng thứ tự với [texts], hoặc null nếu mọi máy chủ đều lỗi. */
    suspend fun translate(texts: List<String>, src: String?, tgt: String): List<String>? =
        withContext(Dispatchers.IO) {
            if (texts.isEmpty()) return@withContext emptyList()
            val results = ArrayList<String>(texts.size)
            for (chunk in chunks(texts)) {
                results += translateChunk(chunk, src, tgt) ?: return@withContext null
            }
            lastError = null
            results
        }

    private suspend fun translateChunk(chunk: List<String>, src: String?, tgt: String): List<String>? {
        val start = preferred
        var firstError: Throwable? = null
        for (k in endpoints.indices) {
            val idx = (start + k) % endpoints.size
            val ep = endpoints[idx]
            // Mỗi máy chủ được thử lại 1 lần nếu lỗi mạng tạm thời
            for (attempt in 0..1) {
                try {
                    val out = if (ep.baseUrl != null) requestMulti(ep.baseUrl, chunk, src, tgt)
                    else requestLegacy(chunk, src, tgt)
                    if (out.size == chunk.size) {
                        if (preferred != idx) Log.i(TAG, "switched to endpoint ${ep.name}")
                        preferred = idx
                        return out
                    }
                    throw IOException("size mismatch ${out.size} != ${chunk.size}")
                } catch (t: Throwable) {
                    Log.w(TAG, "${ep.name} attempt $attempt failed: $t")
                    if (firstError == null || firstError is HttpError && t !is HttpError) firstError = t
                    // Không có mạng → các máy chủ khác cũng sẽ lỗi, dừng sớm
                    if (t is UnknownHostException && k == 0 && attempt == 1) {
                        lastError = describe(t)
                        return null
                    }
                    val transient = t is SocketTimeoutException || (t is HttpError && t.code >= 500)
                    if (!transient || attempt == 1) break
                    delay(600)
                }
            }
        }
        lastError = describe(firstError)
        return null
    }

    /** `translate_a/t`: nhiều tham số q → mảng JSON cùng thứ tự. */
    private fun requestMulti(base: String, texts: List<String>, src: String?, tgt: String): List<String> {
        val url = base + "&sl=" + googleCode(src) + "&tl=" + googleCode(tgt)
        val body = texts.joinToString("&") { "q=" + URLEncoder.encode(it, "UTF-8") }
        val json = post(url, body)
        val arr = JSONArray(json)
        return List(arr.length()) { i ->
            when (val item = arr.get(i)) {
                is JSONArray -> item.optString(0, "")
                else -> item.toString()
            }.let(::unescape)
        }
    }

    /** Điểm cũ `translate_a/single`: chỉ nhận 1 chuỗi → nối các đoạn bằng xuống dòng. */
    private fun requestLegacy(texts: List<String>, src: String?, tgt: String): List<String> {
        val url = "https://translate.googleapis.com/translate_a/single?client=gtx&dt=t" +
            "&sl=" + googleCode(src) + "&tl=" + googleCode(tgt)
        val flat = texts.map { it.replace('\n', ' ') }
        val json = post(url, "q=" + URLEncoder.encode(flat.joinToString("\n"), "UTF-8"))
        val sentences = JSONArray(json).getJSONArray(0)
        val sb = StringBuilder()
        for (i in 0 until sentences.length()) {
            val item = sentences.optJSONArray(i) ?: continue
            if (!item.isNull(0)) sb.append(item.getString(0))
        }
        return sb.split("\n").map { it.trim() }
    }

    private fun post(url: String, body: String): String {
        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 7000
            readTimeout = 10000
            doOutput = true
            setRequestProperty("Content-Type", "application/x-www-form-urlencoded;charset=UTF-8")
            setRequestProperty("User-Agent", UA)
            setRequestProperty("Accept", "application/json,text/plain,*/*")
        }
        try {
            conn.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
            val code = conn.responseCode
            if (code != 200) {
                val err = runCatching { conn.errorStream?.bufferedReader()?.use { it.readText() } }.getOrNull().orEmpty()
                throw HttpError(code, code == 429 || err.contains("Sorry", ignoreCase = true))
            }
            val text = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
            if (text.trimStart().startsWith("<")) throw HttpError(200, true) // trang chặn dạng HTML
            return text
        } finally {
            conn.disconnect()
        }
    }

    private fun describe(t: Throwable?): String = when (t) {
        null -> "lỗi không xác định"
        is UnknownHostException -> "không có kết nối mạng (hoặc DNS/VPN chặn Google)"
        is SocketTimeoutException -> "mạng quá chậm, hết thời gian chờ"
        is SSLException -> "lỗi bảo mật SSL (kiểm tra ngày giờ máy hoặc Wi-Fi công cộng)"
        is HttpError -> if (t.blocked) "Google tạm chặn truy cập từ mạng này (HTTP ${t.code})"
        else "máy chủ Google trả lỗi HTTP ${t.code}"
        is java.net.ConnectException -> "không kết nối được máy chủ (tường lửa / chặn quảng cáo?)"
        is org.json.JSONException -> "Google trả dữ liệu không đúng định dạng"
        else -> t.javaClass.simpleName + (t.message?.let { ": $it" } ?: "")
    }

    private fun chunks(texts: List<String>): List<List<String>> {
        val out = ArrayList<List<String>>()
        var cur = ArrayList<String>()
        var len = 0
        for (t in texts) {
            if (cur.isNotEmpty() && (len + t.length > MAX_CHARS || cur.size >= MAX_ITEMS)) {
                out += cur
                cur = ArrayList()
                len = 0
            }
            cur += t
            len += t.length
        }
        if (cur.isNotEmpty()) out += cur
        return out
    }

    private fun unescape(s: String): String {
        if (!s.contains('&')) return s
        return s.replace("&#39;", "'").replace("&quot;", "\"").replace("&lt;", "<")
            .replace("&gt;", ">").replace("&amp;", "&")
    }

    /** Mã ngôn ngữ ML Kit → mã Google Dịch. */
    private fun googleCode(code: String?): String = when (code) {
        null -> "auto"
        "zh" -> "zh-CN"
        "he" -> "iw"
        else -> code
    }
}
