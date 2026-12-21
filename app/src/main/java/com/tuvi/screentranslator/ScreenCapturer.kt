package com.tuvi.screentranslator

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.Rect
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.Image
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.util.DisplayMetrics
import android.util.Log
import android.view.WindowManager
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Một khung hình chụp được từ màn hình. [scale] = kích thước bitmap / kích thước màn hình thật.
 * [originX]/[originY] = vị trí góc trên-trái của ảnh đã cắt trên màn hình thật (px).
 */
class CapturedFrame(val bitmap: Bitmap, val scale: Float, val originX: Int = 0, val originY: Int = 0)

/**
 * Nhận luồng hình ảnh màn hình qua MediaProjection (cùng cơ chế với ghi màn hình / cast màn hình):
 * MediaProjection → VirtualDisplay → ImageReader. Khung hình mới nhất luôn được giữ lại để
 * có thể lấy ra bất cứ lúc nào, kể cả khi màn hình đứng yên.
 */
class ScreenCapturer(
    private val context: Context,
    private val projection: MediaProjection,
) {
    private val thread = HandlerThread("ScreenCapture").apply { start() }
    private val handler = Handler(thread.looper)
    private val lock = Any()

    private var reader: ImageReader? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var latestImage: Image? = null

    private var captureWidth = 0
    private var captureHeight = 0
    private var scale = 1f

    fun start() {
        val (w, h, dpi) = computeSize()
        val newReader = createReader(w, h)
        reader = newReader
        virtualDisplay = projection.createVirtualDisplay(
            "ScreenTranslator",
            w, h, dpi,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
            newReader.surface,
            null,
            handler,
        )
    }

    /** Gọi khi xoay màn hình / đổi kích thước: đổi VirtualDisplay sang ImageReader mới. */
    fun refreshSize() {
        handler.post {
            val (w, h, dpi) = computeSize()
            if (w == captureWidth && h == captureHeight) return@post
            val vd = virtualDisplay ?: return@post
            val old = reader
            val newReader = createReader(w, h)
            vd.resize(w, h, dpi)
            vd.surface = newReader.surface
            reader = newReader
            synchronized(lock) {
                latestImage?.close()
                latestImage = null
            }
            old?.close()
        }
    }

    /**
     * Lấy khung hình mới nhất dưới dạng Bitmap. Các vùng trong [maskScreenRects] (toạ độ màn hình
     * thật, ví dụ cửa sổ nổi của chính app) được tô đen để OCR không đọc lại bản dịch.
     */
    /** Chụp màn hình; nếu có [region] (tỉ lệ 0–1 theo màn hình) thì chỉ trả về phần trong vùng đó. */
    suspend fun capture(maskScreenRects: List<Rect> = emptyList(), region: RectF? = null): CapturedFrame? =
        suspendCancellableCoroutine { cont ->
            handler.post {
                val frame = try {
                    synchronized(lock) { latestImage?.let { imageToBitmap(it) } }
                        ?.also { applyMask(it, maskScreenRects) }
                        ?.let { cropToRegion(it, region) }
                } catch (t: Throwable) {
                    Log.e(TAG, "capture failed", t)
                    null
                }
                if (cont.isActive) cont.resume(frame) else frame?.bitmap?.recycle()
            }
        }

    fun release() {
        handler.post {
            try {
                virtualDisplay?.release()
            } catch (_: Throwable) {
            }
            virtualDisplay = null
            synchronized(lock) {
                latestImage?.close()
                latestImage = null
            }
            reader?.close()
            reader = null
            thread.quitSafely()
        }
    }

    // ---------------------------------------------------------------------------------------

    @SuppressLint("WrongConstant")
    private fun createReader(w: Int, h: Int): ImageReader {
        captureWidth = w
        captureHeight = h
        return ImageReader.newInstance(w, h, PixelFormat.RGBA_8888, 3).apply {
            setOnImageAvailableListener({ r ->
                val img = try {
                    r.acquireLatestImage()
                } catch (t: Throwable) {
                    null
                } ?: return@setOnImageAvailableListener
                synchronized(lock) {
                    latestImage?.close()
                    latestImage = img
                }
            }, handler)
        }
    }

    /** Trả về (rộng, cao, dpi) cho VirtualDisplay; thu nhỏ để cạnh ngắn ≤ 1080px cho OCR nhanh. */
    private fun computeSize(): Triple<Int, Int, Int> {
        val wm = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
        val realW: Int
        val realH: Int
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val b = wm.maximumWindowMetrics.bounds
            realW = b.width()
            realH = b.height()
        } else {
            val dm = DisplayMetrics()
            @Suppress("DEPRECATION")
            wm.defaultDisplay.getRealMetrics(dm)
            realW = dm.widthPixels
            realH = dm.heightPixels
        }
        val shortSide = min(realW, realH)
        scale = if (shortSide > MAX_SHORT_SIDE) MAX_SHORT_SIDE.toFloat() / shortSide else 1f
        val w = max(1, (realW * scale).roundToInt())
        val h = max(1, (realH * scale).roundToInt())
        val dpi = max(1, (context.resources.displayMetrics.densityDpi * scale).roundToInt())
        return Triple(w, h, dpi)
    }

    private fun imageToBitmap(image: Image): Bitmap {
        val plane = image.planes[0]
        val buffer = plane.buffer.apply { rewind() }
        val pixelStride = plane.pixelStride
        val rowStride = plane.rowStride
        val paddedWidth = rowStride / pixelStride
        val padded = Bitmap.createBitmap(paddedWidth, image.height, Bitmap.Config.ARGB_8888)
        padded.copyPixelsFromBuffer(buffer)
        if (paddedWidth == image.width) return padded
        // Cắt phần đệm (row padding) – bitmap kết quả phải "mutable" để có thể tô vùng che.
        val cropped = Bitmap.createBitmap(image.width, image.height, Bitmap.Config.ARGB_8888)
        android.graphics.Canvas(cropped).drawBitmap(padded, 0f, 0f, null)
        padded.recycle()
        return cropped
    }

    /** Cắt bitmap theo vùng quét. Bitmap gốc được giải phóng khi đã cắt. */
    private fun cropToRegion(full: Bitmap, region: RectF?): CapturedFrame {
        if (region == null) return CapturedFrame(full, scale)
        val l = (region.left * full.width).roundToInt().coerceIn(0, full.width - 1)
        val t = (region.top * full.height).roundToInt().coerceIn(0, full.height - 1)
        val r = (region.right * full.width).roundToInt().coerceIn(l + 1, full.width)
        val b = (region.bottom * full.height).roundToInt().coerceIn(t + 1, full.height)
        if (l == 0 && t == 0 && r == full.width && b == full.height) return CapturedFrame(full, scale)
        val cropped = Bitmap.createBitmap(full, l, t, r - l, b - t)
        full.recycle()
        return CapturedFrame(cropped, scale, (l / scale).roundToInt(), (t / scale).roundToInt())
    }

    private fun applyMask(bitmap: Bitmap, rects: List<Rect>) {
        if (rects.isEmpty()) return
        val canvas = android.graphics.Canvas(bitmap)
        val paint = android.graphics.Paint().apply { color = android.graphics.Color.BLACK }
        for (r in rects) {
            canvas.drawRect(
                r.left * scale, r.top * scale, r.right * scale, r.bottom * scale, paint
            )
        }
    }

    companion object {
        private const val TAG = "ScreenCapturer"
        private const val MAX_SHORT_SIDE = 1080
    }
}
