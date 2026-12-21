package com.tuvi.screentranslator

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.projection.MediaProjectionConfig
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.content.res.ColorStateList
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.mlkit.nl.translate.TranslateLanguage
import com.tuvi.screentranslator.databinding.ActivityMainBinding
import com.tuvi.screentranslator.databinding.ItemGuideStepBinding
import kotlinx.coroutines.launch

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var prefs: Prefs
    private val engine by lazy { TranslatorEngine() }
    private lateinit var speech: SpeechController

    /** Hộp thoại hệ thống xin quyền ghi / cast màn hình (MediaProjection). */
    private val projectionLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val data = result.data
            if (result.resultCode == RESULT_OK && data != null) {
                ContextCompat.startForegroundService(
                    this, ScreenTranslateService.startIntent(this, result.resultCode, data)
                )
                Toast.makeText(this, "Đã bật! Thoát ra, mở ứng dụng cần dịch rồi chạm bong bóng nổi.", Toast.LENGTH_LONG).show()
            } else {
                Toast.makeText(this, "Bạn chưa cho phép ghi màn hình", Toast.LENGTH_SHORT).show()
            }
        }

    private val notificationPermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) {
            // Dù được cấp hay không vẫn tiếp tục (thông báo chỉ để hiển thị nút Dừng)
            requestProjection()
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)
        prefs = Prefs(this)
        speech = SpeechController(this) { runOnUiThread { renderVoice() } }

        setupLanguagePickers()
        setupModeOptions()
        setupDisplayOptions()
        setupSpeechOptions()
        setupGuide()

        binding.btnOverlayPermission.setOnClickListener { openOverlaySettings() }
        binding.btnBatteryPermission.setOnClickListener { requestIgnoreBattery() }
        binding.btnScanRegion.setOnClickListener {
            if (!canDrawOverlays()) {
                openOverlaySettings()
                return@setOnClickListener
            }
            ScanRegionEditor(applicationContext, prefs) { renderScanRegion() }.show()
        }
        renderScanRegion()
        binding.switchShowRegion.isChecked = prefs.showScanRegion
        binding.switchShowRegion.setOnCheckedChangeListener { _, checked -> prefs.showScanRegion = checked }
        binding.rowShowRegion.setOnClickListener { binding.switchShowRegion.toggle() }
        binding.btnDownload.setOnClickListener { downloadModels() }
        binding.btnStart.setOnClickListener {
            if (ScreenTranslateService.running.value) ScreenTranslateService.stop(this) else startFlow()
        }

        showLastCrashIfAny()

        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                ScreenTranslateService.running.collect { running -> renderRunning(running) }
            }
        }
    }

    /** Nếu lần trước app bị crash → hiện nội dung lỗi để người dùng sao chép gửi lại. */
    private fun showLastCrashIfAny() {
        val file = App.crashFile(this)
        if (!file.exists()) return
        val report = runCatching { file.readText() }.getOrDefault("")
        file.delete()
        if (report.isBlank()) return
        MaterialAlertDialogBuilder(this)
            .setTitle("Lần trước ứng dụng bị lỗi")
            .setMessage(report.take(3000))
            .setPositiveButton("Sao chép lỗi") { _, _ ->
                val cm = getSystemService(Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
                cm.setPrimaryClip(android.content.ClipData.newPlainText("crash", report))
                Toast.makeText(this, "Đã sao chép – hãy dán gửi cho nhà phát triển", Toast.LENGTH_LONG).show()
            }
            .setNegativeButton("Đóng", null)
            .show()
    }

    override fun onResume() {
        super.onResume()
        binding.cardOverlayPermission.visibility =
            if (canDrawOverlays()) View.GONE else View.VISIBLE
        binding.cardBatteryPermission.visibility =
            if (isIgnoringBattery()) View.GONE else View.VISIBLE
        refreshModelStatus()
    }

    /** Gửi thử một câu tới Google Dịch và báo kết quả (giúp người dùng tự chẩn đoán mạng). */
    private fun testOnlineConnection() {
        val btn = binding.btnTestOnline
        btn.isEnabled = false
        btn.text = "Đang kiểm tra…"
        val sample = "Hello! Your translation service is working."
        lifecycleScope.launch {
            val t0 = System.currentTimeMillis()
            val result = OnlineTranslator.translate(listOf(sample), null, prefs.targetCode)
            val ms = System.currentTimeMillis() - t0
            btn.isEnabled = true
            btn.text = "Kiểm tra kết nối"
            if (isFinishing) return@launch
            if (result != null) {
                MaterialAlertDialogBuilder(this@MainActivity)
                    .setTitle("Google Dịch hoạt động tốt")
                    .setMessage("Thời gian phản hồi: $ms ms\n\n“$sample”\n→ “${result.firstOrNull().orEmpty()}”")
                    .setPositiveButton("OK", null)
                    .show()
            } else {
                MaterialAlertDialogBuilder(this@MainActivity)
                    .setTitle("Không kết nối được Google Dịch")
                    .setMessage(
                        "Lý do: ${OnlineTranslator.lastError ?: "không rõ"}\n\n" +
                            "Bạn có thể thử:\n" +
                            "• Kiểm tra Wi-Fi / dữ liệu di động\n" +
                            "• Tắt VPN, DNS riêng hoặc ứng dụng chặn quảng cáo\n" +
                            "• Đổi sang mạng khác rồi thử lại\n\n" +
                            "Trong lúc đó ứng dụng sẽ tự dùng gói dịch ngoại tuyến."
                    )
                    .setPositiveButton("Thử lại") { _, _ -> testOnlineConnection() }
                    .setNegativeButton("Đóng", null)
                    .show()
            }
        }
    }

    override fun onDestroy() {
        engine.close()
        speech.shutdown()
        super.onDestroy()
    }

    // ------------------------------------------------------------------ Cài đặt

    private fun setupLanguagePickers() {
        renderLanguages()
        binding.sourceBox.setOnClickListener {
            val sources = Languages.sources
            LanguagePicker.show(
                this, "Dịch từ",
                sources.map { LanguagePicker.Option(it.code, it.label, it.hint) },
                prefs.sourceCode,
                Languages.popularCount(sources.map { it.code }),
            ) { picked ->
                prefs.sourceCode = picked.code
                renderLanguages()
            }
        }
        binding.targetBox.setOnClickListener {
            val targets = Languages.targets
            LanguagePicker.show(
                this, "Dịch sang",
                targets.map { LanguagePicker.Option(it.code, it.label, it.hint) },
                prefs.targetCode,
                Languages.popularCount(targets.map { it.code }),
            ) { picked ->
                picked.code?.let { prefs.targetCode = it }
                renderLanguages()
            }
        }
        binding.btnSwap.setOnClickListener {
            val src = prefs.sourceCode
            val tgt = prefs.targetCode
            val newSource = Languages.sources.firstOrNull { it.code == tgt }
            val newTarget = Languages.targets.firstOrNull { it.code == src }
            if (src == null || newSource == null || newTarget == null) {
                Toast.makeText(this, "Không thể đổi chiều với lựa chọn hiện tại", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            prefs.sourceCode = newSource.code
            prefs.targetCode = newTarget.code
            binding.btnSwap.animate().rotationBy(180f).setDuration(250).start()
            renderLanguages()
        }
    }

    private fun renderLanguages() {
        val src = Languages.source(prefs.sourceCode)
        binding.sourceLabel.text = if (src.code == null) "Tự động" else src.label
        binding.targetLabel.text = Languages.target(prefs.targetCode).label
        refreshModelStatus()
        if (::speech.isInitialized) renderVoice()
    }

    private fun setupModeOptions() {
        renderMode()
        binding.modeOverlay.setOnClickListener { prefs.mode = TranslateMode.OVERLAY; renderMode() }
        binding.modeSubtitle.setOnClickListener { prefs.mode = TranslateMode.SUBTITLE; renderMode() }
        binding.modeRead.setOnClickListener { prefs.mode = TranslateMode.READ; renderMode() }

        val seconds = (prefs.intervalMs / 500L * 0.5f).coerceIn(0.5f, 5f)
        binding.sliderInterval.value = seconds
        updateIntervalLabel(seconds)
        binding.sliderInterval.addOnChangeListener { _, value, fromUser ->
            updateIntervalLabel(value)
            if (fromUser) prefs.intervalMs = (value * 1000).toLong()
        }

        binding.switchOnline.isChecked = prefs.onlineTranslate
        binding.switchOnline.setOnCheckedChangeListener { _, checked -> prefs.onlineTranslate = checked }
        binding.rowOnline.setOnClickListener { binding.switchOnline.toggle() }
        binding.btnTestOnline.setOnClickListener { testOnlineConnection() }

        binding.switchOriginal.isChecked = prefs.showOriginal
        binding.switchOriginal.setOnCheckedChangeListener { _, checked -> prefs.showOriginal = checked }
    }

    // ------------------------------------------------------------------ Đọc to

    private fun setupSpeechOptions() {
        binding.switchSpeak.setOnCheckedChangeListener { _, checked ->
            if (prefs.mode != TranslateMode.READ) prefs.speakEnabled = checked
        }
        binding.rowSpeak.setOnClickListener { if (binding.switchSpeak.isEnabled) binding.switchSpeak.toggle() }

        binding.speakToggle.addOnButtonCheckedListener { _, id, checked ->
            if (!checked || prefs.mode == TranslateMode.READ) return@addOnButtonCheckedListener
            prefs.speakTranslated = id == R.id.btnSpeakTranslated
            renderVoice()
        }
        renderSpeechEnabled()
        binding.rowVoice.setOnClickListener { pickVoice() }

        binding.sliderRate.value = prefs.speechRatePct.toFloat()
        binding.txtRate.text = "${prefs.speechRatePct}%"
        binding.sliderRate.addOnChangeListener { _, value, fromUser ->
            binding.txtRate.text = "${value.toInt()}%"
            if (fromUser) prefs.speechRatePct = value.toInt()
        }
        binding.sliderPitch.value = prefs.speechPitchPct.toFloat()
        binding.txtPitch.text = "${prefs.speechPitchPct}%"
        binding.sliderPitch.addOnChangeListener { _, value, fromUser ->
            binding.txtPitch.text = "${value.toInt()}%"
            if (fromUser) prefs.speechPitchPct = value.toInt()
        }

        binding.btnTestSpeech.setOnClickListener { playSample() }
        renderVoice()
    }

    /**
     * Chế độ Chỉ đọc luôn đọc bản gốc và tự đọc, nên khoá công tắc / lựa chọn Bản dịch–Bản gốc.
     * Các mục này chỉ hiển thị trạng thái, không ghi đè cài đặt đã lưu.
     */
    private fun renderSpeechEnabled() {
        val readOnly = prefs.mode == TranslateMode.READ
        binding.switchSpeak.isChecked = readOnly || prefs.speakEnabled
        binding.switchSpeak.isEnabled = !readOnly
        binding.rowSpeak.alpha = if (readOnly) 0.5f else 1f
        binding.txtSpeakSub.text = if (readOnly) "Chế độ Chỉ đọc luôn đọc to bản gốc" else "Đọc to sau mỗi lần quét"
        binding.speakToggle.isEnabled = !readOnly
        binding.speakToggle.alpha = if (readOnly) 0.5f else 1f
        val checkedId = if (readOnly || !prefs.speakTranslated) R.id.btnSpeakOriginal else R.id.btnSpeakTranslated
        if (binding.speakToggle.checkedButtonId != checkedId) binding.speakToggle.check(checkedId)
    }

    /** Ngôn ngữ dùng để đọc: bản dịch → ngôn ngữ đích; bản gốc → ngôn ngữ nguồn (null nếu Tự động). */
    private fun speechLanguage(): String? =
        if (prefs.mode != TranslateMode.READ && prefs.speakTranslated) prefs.targetCode else prefs.sourceCode

    private fun renderVoice() {
        val lang = speechLanguage()
        if (lang == null) {
            binding.txtSpeechLang.text = "Bản gốc đang “Tự động”: sẽ tự nhận diện khi đọc"
            binding.txtVoice.text = "Mặc định"
            return
        }
        binding.txtSpeechLang.text = "Ngôn ngữ đọc: ${Languages.displayName(lang)}"
        val voices = speech.voicesFor(lang)
        binding.txtVoice.text = when {
            !speech.isReady -> "Đang tải…"
            voices.isEmpty() -> "Chưa có giọng"
            else -> {
                val chosen = prefs.voiceFor(lang)
                val i = voices.indexOfFirst { it.name == chosen }
                if (i >= 0) SpeechController.voiceLabel(i, voices[i]) else "Mặc định của máy"
            }
        }
    }

    private fun pickVoice() {
        val lang = speechLanguage() ?: run {
            Toast.makeText(this, "Hãy chọn ngôn ngữ nguồn cụ thể để chọn giọng đọc riêng", Toast.LENGTH_SHORT).show()
            return
        }
        val voices = speech.voicesFor(lang)
        if (voices.isEmpty()) {
            Toast.makeText(
                this,
                "Máy chưa có giọng đọc cho ${Languages.displayName(lang)}. Hãy cài thêm trong Cài đặt của máy.",
                Toast.LENGTH_LONG,
            ).show()
            return
        }
        val labels = (listOf("Mặc định của máy") + voices.mapIndexed { i, v -> SpeechController.voiceLabel(i, v) })
            .toTypedArray()
        val current = (prefs.voiceFor(lang)?.let { n -> voices.indexOfFirst { it.name == n } } ?: -1) + 1
        MaterialAlertDialogBuilder(this)
            .setTitle("Giọng đọc · ${Languages.displayName(lang)}")
            .setSingleChoiceItems(labels, current) { dialog, which ->
                val voice = if (which == 0) null else voices[which - 1]
                if (voice != null && !SpeechController.isInstalled(voice)) {
                    Toast.makeText(
                        this,
                        "Giọng này chưa được tải về. Hãy tải trong Cài đặt rồi quay lại.",
                        Toast.LENGTH_LONG,
                    ).show()
                    openTtsSettings()
                    dialog.dismiss()
                    return@setSingleChoiceItems
                }
                prefs.setVoiceFor(lang, voice?.name)
                renderVoice()
                playSample()
                dialog.dismiss()
            }
            .setNeutralButton("Cài thêm giọng") { _, _ -> openTtsSettings() }
            .setNegativeButton("Đóng", null)
            .show()
    }

    /** Mở màn hình cài đặt “Chuyển văn bản thành giọng nói” của máy để tải thêm giọng. */
    private fun openTtsSettings() {
        try {
            startActivity(Intent("com.android.settings.TTS_SETTINGS"))
        } catch (_: ActivityNotFoundException) {
            startActivity(Intent(Settings.ACTION_SETTINGS))
        }
    }

    private fun playSample() {
        val lang = speechLanguage() ?: "en"
        speech.speak(
            SpeechController.sampleFor(lang),
            lang,
            prefs.voiceFor(lang),
            prefs.speechRatePct / 100f,
            prefs.speechPitchPct / 100f,
        ) { Toast.makeText(this, it, Toast.LENGTH_LONG).show() }
    }

    // ------------------------------------------------------------------ Hiển thị bản dịch

    private fun setupDisplayOptions() {
        binding.sliderTextScale.addOnChangeListener { _, value, fromUser ->
            if (fromUser) prefs.textScale = value / 100f
            renderDisplay()
        }
        binding.sliderOpacity.addOnChangeListener { _, value, fromUser ->
            if (fromUser) prefs.bgOpacity = value.toInt()
            renderDisplay()
        }
        binding.themeToggle.addOnButtonCheckedListener { _, id, checked ->
            if (!checked) return@addOnButtonCheckedListener
            val light = id == R.id.btnThemeLight
            if (prefs.lightTheme != light) prefs.lightTheme = light
            renderDisplay()
        }
        binding.btnResetDisplay.setOnClickListener {
            prefs.resetDisplay()
            syncDisplayControls()
        }
        syncDisplayControls()
    }

    /** Đưa giá trị đã lưu lên các thanh trượt / nút chọn. */
    private fun syncDisplayControls() {
        val st = prefs.overlayStyle
        binding.sliderTextScale.value = (Math.round(st.textScale * 10f) * 10f).coerceIn(80f, 150f)
        binding.sliderOpacity.value = ((prefs.bgOpacity / 5) * 5f).coerceIn(40f, 100f)
        binding.themeToggle.check(if (st.light) R.id.btnThemeLight else R.id.btnThemeDark)
        renderDisplay()
    }

    /** Vẽ khung xem trước giống hệt bản dịch sẽ hiện trên màn hình. */
    private fun renderDisplay() {
        val st = prefs.overlayStyle
        binding.txtTextScale.text = "${Math.round(st.textScale * 100)}%"
        binding.txtOpacity.text = "${prefs.bgOpacity}%"
        val radius = 6 * resources.displayMetrics.density
        for ((tv, size) in listOf(binding.previewTitle to 18f, binding.previewBody to 14f)) {
            tv.setTextColor(st.text)
            tv.textSize = size * st.textScale
            tv.background = android.graphics.drawable.GradientDrawable().apply {
                cornerRadius = radius
                setColor(st.background)
                setStroke(resources.displayMetrics.density.toInt().coerceAtLeast(1), st.border)
            }
        }
    }

    private fun renderMode() {
        val mode = prefs.mode
        binding.modeOverlay.isChecked = mode == TranslateMode.OVERLAY
        binding.modeSubtitle.isChecked = mode == TranslateMode.SUBTITLE
        binding.modeRead.isChecked = mode == TranslateMode.READ
        binding.subtitleOptions.visibility = if (mode == TranslateMode.SUBTITLE) View.VISIBLE else View.GONE
        if (::speech.isInitialized) {
            renderSpeechEnabled()
            renderVoice()
        }
    }

    private fun setupGuide() {
        val steps = listOf(
            "Bấm “Bắt đầu dịch màn hình”" to "Chọn “Toàn bộ màn hình” khi Android hỏi quyền ghi / truyền màn hình.",
            "Mở ứng dụng cần dịch" to "Game, truyện, mạng xã hội… bong bóng dịch sẽ nổi trên màn hình.",
            "Chạm bong bóng để dịch" to "Chạm vào một bản dịch để xem đầy đủ, chạm chỗ trống để đóng. Kéo để di chuyển, nhấn giữ để mở cài đặt.",
        )
        steps.forEachIndexed { i, (title, desc) ->
            val item = ItemGuideStepBinding.inflate(layoutInflater, binding.guideList, false)
            item.stepNumber.text = (i + 1).toString()
            item.stepTitle.text = title
            item.stepDesc.text = desc
            binding.guideList.addView(item.root)
        }
        binding.txtVersion.text = "Phiên bản ${BuildConfig.VERSION_NAME} · Nhận dạng chữ xử lý ngay trên máy"
    }

    private fun renderRunning(running: Boolean) {
        binding.btnStart.text = if (running) "Dừng dịch màn hình" else "Bắt đầu dịch màn hình"
        binding.btnStart.setIconResource(if (running) R.drawable.ic_stop else R.drawable.ic_play)
        binding.btnStart.backgroundTintList = ColorStateList.valueOf(
            ContextCompat.getColor(this, if (running) R.color.danger else R.color.brand)
        )
        binding.statusText.text = if (running) "Đang hoạt động" else "Đang tắt"
        binding.statusDot.setBackgroundResource(if (running) R.drawable.dot_on else R.drawable.dot_off)
    }

    private fun updateIntervalLabel(seconds: Float) {
        binding.txtInterval.text = "%.1f giây".format(seconds)
    }

    // ------------------------------------------------------------------ Gói ngôn ngữ

    private fun neededLanguages(): List<String> {
        val src = prefs.sourceCode
        // Chế độ tự động: tải trước tiếng Anh + ngôn ngữ đích (các ngôn ngữ khác tải khi gặp)
        return listOfNotNull(src ?: TranslateLanguage.ENGLISH, prefs.targetCode).distinct()
    }

    private fun refreshModelStatus() {
        lifecycleScope.launch {
            val langs = neededLanguages().filter { it != TranslateLanguage.ENGLISH }
            val missing = langs.filter { !engine.isModelDownloaded(it) }
            binding.btnDownload.visibility = if (missing.isEmpty()) View.GONE else View.VISIBLE
            binding.txtModelStatus.text = if (missing.isEmpty()) {
                "Đã sẵn sàng · dịch được khi không có mạng"
            } else {
                "Chưa tải: " + missing.joinToString { Languages.displayName(it) }
            }
        }
    }

    private fun downloadModels() {
        val langs = neededLanguages()
        val src = langs.first()
        val tgt = langs.getOrElse(1) { prefs.targetCode }
        if (src == tgt) {
            Toast.makeText(this, "Ngôn ngữ nguồn và đích giống nhau", Toast.LENGTH_SHORT).show()
            return
        }
        binding.btnDownload.isEnabled = false
        binding.downloadProgress.visibility = View.VISIBLE
        binding.txtModelStatus.text = "Đang tải (~30MB mỗi ngôn ngữ)…"
        lifecycleScope.launch {
            try {
                engine.ensureModels(src, tgt)
                Toast.makeText(this@MainActivity, "Đã tải xong gói ngôn ngữ", Toast.LENGTH_SHORT).show()
            } catch (t: Throwable) {
                Toast.makeText(this@MainActivity, "Tải thất bại: ${t.message}", Toast.LENGTH_LONG).show()
            } finally {
                binding.btnDownload.isEnabled = true
                binding.downloadProgress.visibility = View.GONE
                refreshModelStatus()
            }
        }
    }

    // ------------------------------------------------------------------ Bắt đầu

    private fun startFlow() {
        if (!canDrawOverlays()) {
            MaterialAlertDialogBuilder(this)
                .setTitle("Cần quyền hiển thị trên ứng dụng khác")
                .setMessage("Hãy bật quyền này cho “${getString(R.string.app_name)}” để hiện bong bóng và bản dịch nổi, sau đó quay lại ứng dụng và bấm Bắt đầu.")
                .setPositiveButton("Mở cài đặt") { _, _ -> openOverlaySettings() }
                .setNegativeButton("Huỷ", null)
                .show()
            return
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) !=
            PackageManager.PERMISSION_GRANTED
        ) {
            notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
            return
        }
        requestProjection()
    }

    private fun requestProjection() {
        val mpm = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            // Yêu cầu ghi toàn bộ màn hình (không phải 1 ứng dụng) để dịch được mọi thứ
            mpm.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay())
        } else {
            mpm.createScreenCaptureIntent()
        }
        projectionLauncher.launch(intent)
    }

    private fun renderScanRegion() {
        binding.txtScanRegion.text = ScanRegionView.scanRegionLabel(prefs.scanRegion).let {
            if (prefs.scanRegion == null) "Toàn màn hình" else "Khu vực $it"
        }
    }

    private fun isIgnoringBattery(): Boolean {
        val pm = getSystemService(Context.POWER_SERVICE) as android.os.PowerManager
        return pm.isIgnoringBatteryOptimizations(packageName)
    }

    /** Hỏi người dùng bỏ tối ưu pin cho ứng dụng để dịch vụ không bị tạm dừng khi màn hình tắt. */
    private fun requestIgnoreBattery() {
        try {
            startActivity(
                Intent(
                    android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                    Uri.parse("package:$packageName"),
                )
            )
        } catch (_: android.content.ActivityNotFoundException) {
            startActivity(Intent(android.provider.Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
        }
    }

    private fun canDrawOverlays() =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(this)

    private fun openOverlaySettings() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return
        try {
            startActivity(
                Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName"))
            )
        } catch (_: Throwable) {
            startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION))
        }
    }
}
