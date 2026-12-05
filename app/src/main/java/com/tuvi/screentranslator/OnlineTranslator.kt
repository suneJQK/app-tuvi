package com.tuvi.screentranslator

import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/**
 * Dịch online qua Google Dịch – chất lượng tốt hơn nhiều so với mô hình ngoại tuyến,
 * hiểu ngữ cảnh và tự nhận diện ngôn ngữ nguồn. Nhiều đoạn được gửi chung một lần
 * (mỗi đoạn một dòng) để nhanh và ít bị giới hạn truy cập.
 */
object OnlineTranslator {
    private const val TAG = "OnlineTranslator"
    private const val MAX_CHARS = 3500

    /** Trả về danh sách bản dịch cùng thứ tự với [texts], hoặc null nếu lỗi mạng. */
    suspend fun translate(texts: List<String>, src: String?, tgt: String): List<String>? =
        withContext(Dispatchers.IO) {
            val results = ArrayList<String>(texts.size)
            for (chunk in chunks(texts)) {
                val joined = request(chunk.joinToString("\n"), src, tgt) ?: return@withContext null
                var parts = joined.split("\n").map { it.trim() }
                if (parts.size != chunk.size) {
                    // Google gộp/tách dòng khác đi → dịch riêng từng đoạn
                    val single = ArrayList<String>(chunk.size)
                    for (t in chunk) single += (request(t, src, tgt) ?: return@withContext null).trim()
                    parts = single
                }
                results.addAll(parts)
            }
            results
        }

    private fun chunks(texts: List<String>): List<List<String>> {
        val out = ArrayList<List<String>>()
        var cur = ArrayList<String>()
        var len = 0
        for (t in texts) {
            if (cur.isNotEmpty() && len + t.length + 1 > MAX_CHARS) {
                out += cur
                cur = ArrayList()
                len = 0
            }
            cur += t
            len += t.length + 1
        }
        if (cur.isNotEmpty()) out += cur
        return out
    }

    private fun request(q: String, src: String?, tgt: String): String? {
        var conn: HttpURLConnection? = null
        return try {
            val url = URL(
                "https://translate.googleapis.com/translate_a/single?client=gtx&dt=t" +
                    "&sl=" + googleCode(src) + "&tl=" + googleCode(tgt)
            )
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 5000
                readTimeout = 8000
                doOutput = true
                setRequestProperty("Content-Type", "application/x-www-form-urlencoded;charset=UTF-8")
                setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android) ScreenTranslator")
            }
            conn.outputStream.use { it.write(("q=" + URLEncoder.encode(q, "UTF-8")).toByteArray()) }
            if (conn.responseCode != 200) {
                Log.w(TAG, "HTTP ${conn.responseCode}")
                return null
            }
            val body = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
            val sentences = JSONArray(body).getJSONArray(0)
            val sb = StringBuilder()
            for (i in 0 until sentences.length()) {
                val item = sentences.optJSONArray(i) ?: continue
                if (!item.isNull(0)) sb.append(item.getString(0))
            }
            sb.toString()
        } catch (t: Throwable) {
            Log.w(TAG, "request failed: ${t.message}")
            null
        } finally {
            conn?.disconnect()
        }
    }

    /** Mã ngôn ngữ ML Kit → mã Google Dịch. */
    private fun googleCode(code: String?): String = when (code) {
        null -> "auto"
        "zh" -> "zh-CN"
        "he" -> "iw"
        else -> code
    }
}
