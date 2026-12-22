package com.tuvi.screentranslator

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.content.pm.ServiceInfo
import android.content.res.Configuration
import android.hardware.display.DisplayManager
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log
import android.view.ContextThemeWrapper
import android.view.Display
import android.view.WindowManager
import android.widget.Toast
import androidx.core.app.NotificationCompat
import android.graphics.Rect
import android.os.PowerManager
import androidx.core.content.IntentCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

/**
 * Dịch vụ nền giữ phiên ghi/cast màn hình (MediaProjection) và điều phối:
 * chụp khung hình → OCR → dịch → hiển thị lên lớp phủ / khung phụ đề.
 */
class ScreenTranslateService : Service(), OverlayController.Listener {

    companion object {
        private const val TAG = "ScreenTranslateService"
        private const val CHANNEL_ID = "screen_translate"
        private const val NOTIF_ID = 42

        const val ACTION_START = "com.tuvi.screentranslator.START"
        const val ACTION_STOP = "com.tuvi.screentranslator.STOP"
        const val ACTION_EDIT_REGION = "com.tuvi.screentranslator.EDIT_REGION"
        const val EXTRA_RESULT_CODE = "result_code"
        const val EXTRA_RESULT_DATA = "result_data"

        private val _running = MutableStateFlow(false)
        val running: StateFlow<Boolean> = _running

        fun startIntent(context: Context, resultCode: Int, data: Intent) =
            Intent(context, ScreenTranslateService::class.java)
                .setAction(ACTION_START)
                .putExtra(EXTRA_RESULT_CODE, resultCode)
                .putExtra(EXTRA_RESULT_DATA, data)

        fun stop(context: Context) {
            context.startService(
                Intent(context, ScreenTranslateService::class.java).setAction(ACTION_STOP)
            )
        }
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val mainHandler = Handler(Looper.getMainLooper())

    private lateinit var prefs: Prefs
    private lateinit var uiContext: Context
    private var projection: MediaProjection? = null
    private var capturer: ScreenCapturer? = null
    private var overlays: OverlayController? = null
    private var engine: TranslatorEngine? = null
    private var speech: SpeechController? = null

    private var loopJob: Job? = null
    private var busy = false
    private var paused = false
    private var wakeLock: PowerManager.WakeLock? = null
    private var regionEditor: ScanRegionEditor? = null
    private var quickPanel: QuickPanel? = null
    private var lastSignature: String? = null

    private val projectionCallback = object : MediaProjection.Callback() {
        override fun onStop() {
            Log.i(TAG, "MediaProjection stopped (user, status bar, or screen lock)")
            onProjectionLost()
        }
    }

    /**
     * Hệ thống đã dừng ghi màn hình (khoá màn hình, hoặc bấm “Dừng” ở thanh trạng thái).
     * Android không cho ghi tiếp khi màn hình khoá nên dừng quét. Nếu đang đọc thì để đọc nốt
     * rồi mới tắt dịch vụ; muốn quét lại thì mở khoá và bấm “Bắt đầu”.
     */
    private fun onProjectionLost() {
        loopJob?.cancel()
        loopJob = null
        capturer?.release()
        capturer = null
        projection = null
        lastSignature = null
        overlays?.hideTranslations()
        _running.value = false
        val sp = speech
        if (sp != null && sp.isSpeaking) {
            toast("Đã dừng ghi màn hình. Đang đọc nốt, mở khoá và bấm Bắt đầu để quét lại.")
            sp.onIdle = { stopEverything() }
        } else {
            stopEverything()
        }
    }

    private val prefListener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
        if (key != null && key.startsWith("speech_")) return@OnSharedPreferenceChangeListener
        overlays?.setRegionFrame(prefs.showScanRegion, prefs.scanRegion)
        if (key == Prefs.KEY_TEXT_SCALE || key == Prefs.KEY_BG_OPACITY || key == Prefs.KEY_LIGHT_THEME || key == null) {
            overlays?.style = prefs.overlayStyle
            if (key != null) return@OnSharedPreferenceChangeListener
        }
        lastSignature = null
        applyMode()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        prefs = Prefs(this)
        uiContext = ContextThemeWrapper(createOverlayContext(), R.style.Theme_ScreenTranslator)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                stopEverything()
                return START_NOT_STICKY
            }
            ACTION_EDIT_REGION -> {
                if (projection != null) showRegionEditor()
                return START_NOT_STICKY
            }
            ACTION_START -> {
                if (projection != null) return START_NOT_STICKY // đã chạy
                // BẮT BUỘC: vào chế độ foreground (loại mediaProjection) TRƯỚC khi lấy MediaProjection
                startForegroundCompat()
                val code = intent.getIntExtra(EXTRA_RESULT_CODE, 0)
                val data = IntentCompat.getParcelableExtra(intent, EXTRA_RESULT_DATA, Intent::class.java)
                if (data == null) {
                    stopEverything()
                    return START_NOT_STICKY
                }
                try {
                    startSession(code, data)
                } catch (t: Throwable) {
                    Log.e(TAG, "Cannot start session", t)
                    toast("Không thể bắt đầu ghi màn hình: ${t.message}")
                    stopEverything()
                }
            }
            else -> stopSelf()
        }
        return START_NOT_STICKY
    }

    private fun startSession(resultCode: Int, data: Intent) {
        // Còn sót lại từ phiên trước (đang đọc nốt): gỡ để không tạo bong bóng trùng
        overlays?.removeAll()
        overlays = null
        val mpm = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        val mp = mpm.getMediaProjection(resultCode, data)
            ?: throw IllegalStateException("MediaProjection = null")
        // Android 14+: phải đăng ký callback trước khi tạo VirtualDisplay
        mp.registerCallback(projectionCallback, mainHandler)
        projection = mp

        capturer = ScreenCapturer(uiContext, mp).also { it.start() }
        engine = TranslatorEngine().also { e ->
            e.ignoreTopPx = statusBarHeight() + 2
            e.onStatus = { msg ->
                overlays?.setSubtitleStatus(msg)
                toast(msg)
            }
        }
        speech = SpeechController(uiContext)
        overlays = OverlayController(uiContext, this).also {
            it.style = prefs.overlayStyle
            it.showBubble()
            it.setRegionFrame(prefs.showScanRegion, prefs.scanRegion)
        }
        prefs.sp.registerOnSharedPreferenceChangeListener(prefListener)
        // Giữ CPU thức để vòng quét/đọc vẫn chạy khi màn hình tắt
        wakeLock = (getSystemService(Context.POWER_SERVICE) as PowerManager)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "ScreenTranslator:session")
            .apply { setReferenceCounted(false); acquire() }
        _running.value = true
        applyMode()
    }

    /** Bật/tắt khung phụ đề & vòng lặp quét theo chế độ hiện tại. */
    private fun applyMode() {
        val ov = overlays ?: return
        when (prefs.mode) {
            TranslateMode.OVERLAY, TranslateMode.READ -> {
                loopJob?.cancel()
                loopJob = null
                ov.hideSubtitlePanel()
            }
            TranslateMode.SUBTITLE -> {
                ov.hideTranslations()
                ov.showSubtitlePanel()
                ov.setPaused(paused)
                ov.setSubtitleStatus(languageLabel())
                if (loopJob?.isActive != true) {
                    loopJob = scope.launch {
                        delay(400)
                        while (isActive) {
                            if (!paused) runSubtitlePass(force = false)
                            delay(prefs.intervalMs)
                        }
                    }
                }
            }
        }
    }

    private fun languageLabel(): String {
        val src = Languages.source(prefs.sourceCode)
        val srcLabel = if (src.code == null) "Tự động" else src.label
        return "$srcLabel → ${Languages.target(prefs.targetCode).label}"
    }

    // ------------------------------------------------------------------- Chế độ Lớp phủ

    private fun runOverlayPass() {
        val ov = overlays ?: return
        if (busy) return
        busy = true
        scope.launch {
            try {
                ov.hideTranslations()
                // Ẩn bong bóng trong lúc chụp để không che mất chữ nằm bên dưới nó
                ov.setBubbleVisible(false)
                delay(300) // chờ khung hình mới (không còn lớp phủ cũ / bong bóng)
                val frame = try {
                    capturer?.capture(ov.ownWindowRects(), prefs.scanRegion)
                } finally {
                    ov.setBubbleVisible(true)
                    ov.setBusy(true)
                }
                Log.i(TAG, "overlay pass: frame=${frame?.bitmap?.width}x${frame?.bitmap?.height}")
                if (frame == null) {
                    toast("Chưa nhận được hình ảnh màn hình, thử lại sau giây lát")
                    return@launch
                }
                engine?.let { prepareEngine(it, frame) }
                val blocks = try {
                    val raw = engine?.process(frame, Languages.source(prefs.sourceCode), prefs.targetCode, prefs.onlineTranslate).orEmpty()
                    shiftToScreen(raw, frame)
                } finally {
                    frame.bitmap.recycle()
                }
                Log.i(TAG, "overlay pass: ${blocks.size} blocks")
                if (blocks.isEmpty()) {
                    toast("Không tìm thấy chữ cần dịch trên màn hình")
                } else {
                    ov.showTranslations(blocks)
                    speakBlocks(blocks, Languages.source(prefs.sourceCode))
                }
            } catch (t: Throwable) {
                Log.e(TAG, "overlay pass failed", t)
                toast("Lỗi dịch: ${t.message}")
            } finally {
                ov.setBusy(false)
                busy = false
            }
        }
    }

    // ------------------------------------------------------------------- Chế độ Phụ đề

    private suspend fun runSubtitlePass(force: Boolean) {
        val ov = overlays ?: return
        if (busy) return
        busy = true
        try {
            val frame = capturer?.capture(ov.ownWindowRects(), prefs.scanRegion) ?: return
            val src = Languages.source(prefs.sourceCode)
            val eng = engine ?: return
            prepareEngine(eng, frame)
            try {
                // OCR trước, chỉ dịch khi nội dung màn hình thay đổi
                val (text, script) = eng.recognizeFor(frame.bitmap, src, forceDetect = force)
                val signature = text.text.replace(Regex("\\s+"), " ").trim()
                if (!force && signature == lastSignature) return
                lastSignature = signature
                ov.setBusy(true)
                val blocks = shiftToScreen(
                    eng.processText(text, frame.scale, src, prefs.targetCode, prefs.onlineTranslate, script),
                    frame,
                )
                ov.setSubtitle(blocks, prefs.showOriginal)
                speakBlocks(blocks, src)
                ov.setSubtitleStatus(languageLabel())
            } finally {
                frame.bitmap.recycle()
            }
        } catch (t: Throwable) {
            Log.e(TAG, "subtitle pass failed", t)
        } finally {
            ov.setBusy(false)
            busy = false
        }
    }

    // ------------------------------------------------------------------- Chế độ Chỉ đọc

    /** Quét chữ trên màn hình rồi đọc bản gốc (không dịch, không cần Internet). */
    private fun runReadPass() {
        val ov = overlays ?: return
        val sp = speech ?: return
        if (busy) return
        busy = true
        scope.launch {
            try {
                ov.hideTranslations()
                ov.setBubbleVisible(false)
                delay(300)
                val frame = try {
                    capturer?.capture(ov.ownWindowRects(), prefs.scanRegion)
                } finally {
                    ov.setBubbleVisible(true)
                    ov.setBusy(true)
                }
                if (frame == null) {
                    toast("Chưa nhận được hình ảnh màn hình, thử lại sau giây lát")
                    return@launch
                }
                val src = Languages.source(prefs.sourceCode)
                val eng = engine ?: return@launch
                prepareEngine(eng, frame)
                val spoken = try {
                    val (text, script) = eng.recognizeFor(frame.bitmap, src, forceDetect = true)
                    SegmentBuilder.build(text, script, 1f / frame.scale, eng.ignoreTopPx)
                        .sortedWith(compareBy({ it.rect.top }, { it.rect.left }))
                        .joinToString("\n") { it.text }
                } finally {
                    frame.bitmap.recycle()
                }
                Log.i(TAG, "read pass: ${spoken.length} chars")
                if (spoken.isBlank()) {
                    toast("Không tìm thấy chữ để đọc trên màn hình")
                    return@launch
                }
                val lang = src.code ?: eng.detect(spoken) ?: "en"
                sp.speak(
                    spoken, lang, prefs.voiceFor(lang),
                    prefs.speechRatePct / 100f, prefs.speechPitchPct / 100f,
                ) { toast(it) }
            } catch (t: Throwable) {
                Log.e(TAG, "read pass failed", t)
                toast("Lỗi đọc: ${t.message}")
            } finally {
                ov.setBusy(false)
                busy = false
            }
        }
    }

    /**
     * Thanh trạng thái nằm ngoài vùng quét thì không cần bỏ qua nữa; nếu vùng quét bắt đầu
     * dưới thanh trạng thái thì phải đổi ngưỡng về hệ toạ độ của ảnh đã cắt.
     */
    private fun prepareEngine(eng: TranslatorEngine, frame: CapturedFrame) {
        eng.ignoreTopPx = maxOf(0, statusBarHeight() + 2 - frame.originY)
    }

    /** Đổi toạ độ chữ từ ảnh đã cắt về toạ độ màn hình thật. */
    private fun shiftToScreen(blocks: List<TranslatedBlock>, frame: CapturedFrame): List<TranslatedBlock> {
        if (frame.originX == 0 && frame.originY == 0) return blocks
        return blocks.map {
            it.copy(screenRect = Rect(it.screenRect).apply { offset(frame.originX, frame.originY) })
        }
    }

    /** Mở khung chỉnh vùng quét ngay trên màn hình đang dùng (bấm từ thông báo). */
    private fun showRegionEditor() {
        val ed = regionEditor ?: ScanRegionEditor(uiContext, prefs) { regionEditor = null }.also { regionEditor = it }
        try {
            ed.show()
        } catch (t: Throwable) {
            Log.e(TAG, "cannot show region editor", t)
            toast("Cần cấp quyền hiển thị nổi để chỉnh vùng quét")
        }
    }

    // ------------------------------------------------------------------- Đọc to

    /**
     * Đọc kết quả quét (bản dịch hoặc bản gốc, theo cài đặt) từ trên xuống dưới, trái sang phải.
     * Với bản gốc ở chế độ Tự động, ngôn ngữ được nhận diện từ chính văn bản vừa quét.
     */
    private fun speakBlocks(blocks: List<TranslatedBlock>, src: SourceLanguage) {
        val sp = speech ?: return
        val eng = engine ?: return
        if (!prefs.speakEnabled || blocks.isEmpty()) return
        val translated = prefs.speakTranslated
        val text = blocks
            .sortedWith(compareBy<TranslatedBlock>({ it.screenRect.top }, { it.screenRect.left }))
            .joinToString("\n") { if (translated) it.translated else it.original }
        val target = prefs.targetCode
        val rate = prefs.speechRatePct / 100f
        val pitch = prefs.speechPitchPct / 100f
        scope.launch {
            val lang = if (translated) target else (src.code ?: eng.detect(text) ?: "en")
            sp.speak(text, lang, prefs.voiceFor(lang), rate, pitch) { toast(it) }
        }
    }

    // ------------------------------------------------------------------- Sự kiện giao diện

    override fun onBubbleTap() {
        Log.i(TAG, "bubble tap, mode=${prefs.mode}, busy=$busy")
        val sp = speech
        if (sp?.isSpeaking == true) {
            sp.stop() // đang đọc → chạm để dừng, chưa quét lại
            return
        }
        val ov = overlays ?: return
        when (prefs.mode) {
            TranslateMode.OVERLAY -> if (ov.isOverlayShown) ov.hideTranslations() else runOverlayPass()
            TranslateMode.SUBTITLE -> onRefresh()
            TranslateMode.READ -> runReadPass()
        }
    }

    /** Bấm giữ bong bóng → bảng tùy chỉnh nhanh (chạm lần nữa để đóng). */
    override fun onBubbleLongPress() {
        overlays?.hideTranslations()
        quickPanel?.let { if (it.isShowing) { it.close(); return } }
        val panel = QuickPanel(uiContext, prefs, object : QuickPanel.Callbacks {
            override fun onEditRegion() = showRegionEditor()
            override fun onOpenSettings() {
                startActivity(
                    Intent(this@ScreenTranslateService, MainActivity::class.java)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                )
            }
            override fun onClosed() = Unit
        })
        quickPanel = panel
        try {
            panel.show()
        } catch (t: Throwable) {
            Log.e(TAG, "cannot show quick panel", t)
            toast("Cần cấp quyền hiển thị nổi để mở tùy chỉnh nhanh")
        }
    }

    override fun onOverlayDismissed() = Unit

    override fun onPauseToggle() {
        paused = !paused
        overlays?.setPaused(paused)
        overlays?.setSubtitleStatus(if (paused) "Đã tạm dừng" else languageLabel())
    }

    override fun onRefresh() {
        scope.launch { runSubtitlePass(force = true) }
    }

    override fun onCloseRequested() = stopEverything()

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        capturer?.refreshSize()
        overlays?.onConfigurationChanged()
        overlays?.setRegionFrame(prefs.showScanRegion, prefs.scanRegion)
        lastSignature = null
    }

    // ------------------------------------------------------------------- Vòng đời

    private fun stopEverything() {
        loopJob?.cancel()
        loopJob = null
        speech?.shutdown()
        speech = null
        regionEditor?.close()
        regionEditor = null
        quickPanel?.close()
        quickPanel = null
        prefs.sp.unregisterOnSharedPreferenceChangeListener(prefListener)
        wakeLock?.let { if (it.isHeld) it.release() }
        wakeLock = null
        overlays?.removeAll()
        overlays = null
        capturer?.release()
        capturer = null
        projection?.let {
            try {
                it.unregisterCallback(projectionCallback)
                it.stop()
            } catch (_: Throwable) {
            }
        }
        projection = null
        engine?.close()
        engine = null
        _running.value = false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE)
        } else {
            @Suppress("DEPRECATION")
            stopForeground(true)
        }
        stopSelf()
    }

    override fun onDestroy() {
        if (projection != null) stopEverything()
        scope.cancel()
        _running.value = false
        super.onDestroy()
    }

    private fun startForegroundCompat() {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            nm.createNotificationChannel(
                NotificationChannel(CHANNEL_ID, "Dịch màn hình", NotificationManager.IMPORTANCE_LOW)
            )
        }
        val piFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val stopPi = PendingIntent.getService(
            this, 1, Intent(this, ScreenTranslateService::class.java).setAction(ACTION_STOP), piFlags
        )
        val openPi = PendingIntent.getActivity(
            this, 2, Intent(this, MainActivity::class.java), piFlags
        )
        val regionPi = PendingIntent.getService(
            this, 3, Intent(this, ScreenTranslateService::class.java).setAction(ACTION_EDIT_REGION), piFlags
        )
        val notification: Notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle("Đang dịch màn hình")
            .setContentText("Chạm bong bóng nổi để dịch · nhấn giữ để mở cài đặt")
            .setContentIntent(openPi)
            .addAction(R.drawable.ic_layers, "Vùng quét", regionPi)
            .addAction(R.drawable.ic_close, "Dừng", stopPi)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIF_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
        } else {
            startForeground(NOTIF_ID, notification)
        }
    }

    /** Context gắn với màn hình chính, dùng để thêm cửa sổ nổi (khuyến nghị từ Android 11). */
    private fun createOverlayContext(): Context {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return this
        val dm = getSystemService(Context.DISPLAY_SERVICE) as DisplayManager
        val display = dm.getDisplay(Display.DEFAULT_DISPLAY) ?: return this
        return createDisplayContext(display)
            .createWindowContext(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, null)
    }

    private fun statusBarHeight(): Int {
        val id = resources.getIdentifier("status_bar_height", "dimen", "android")
        return if (id > 0) resources.getDimensionPixelSize(id) else (24 * resources.displayMetrics.density).toInt()
    }

    private fun toast(msg: String) {
        mainHandler.post { Toast.makeText(applicationContext, msg, Toast.LENGTH_SHORT).show() }
    }
}
