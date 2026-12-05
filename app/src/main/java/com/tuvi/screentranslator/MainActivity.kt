package com.tuvi.screentranslator

import android.Manifest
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
import android.widget.AdapterView
import android.widget.ArrayAdapter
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
import kotlinx.coroutines.launch

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var prefs: Prefs
    private val engine by lazy { TranslatorEngine() }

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

        setupLanguagePickers()
        setupModeOptions()

        binding.btnOverlayPermission.setOnClickListener { openOverlaySettings() }
        binding.btnDownload.setOnClickListener { downloadModels() }
        binding.btnStart.setOnClickListener {
            if (ScreenTranslateService.running.value) ScreenTranslateService.stop(this) else startFlow()
        }

        showLastCrashIfAny()

        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                ScreenTranslateService.running.collect { running ->
                    binding.btnStart.text = if (running) "Dừng dịch màn hình" else "Bắt đầu dịch màn hình"
                }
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
        refreshModelStatus()
    }

    override fun onDestroy() {
        engine.close()
        super.onDestroy()
    }

    // ------------------------------------------------------------------ Cài đặt

    private fun setupLanguagePickers() {
        val sources = Languages.sources
        binding.spinnerSource.adapter = ArrayAdapter(
            this, android.R.layout.simple_spinner_dropdown_item, sources.map { it.label }
        )
        binding.spinnerSource.setSelection(sources.indexOf(Languages.source(prefs.sourceCode)))
        binding.spinnerSource.onItemSelectedListener = simpleListener { pos ->
            if (prefs.sourceCode != sources[pos].code) prefs.sourceCode = sources[pos].code
            refreshModelStatus()
        }

        val targets = Languages.targets
        binding.spinnerTarget.adapter = ArrayAdapter(
            this, android.R.layout.simple_spinner_dropdown_item, targets.map { it.label }
        )
        binding.spinnerTarget.setSelection(targets.indexOf(Languages.target(prefs.targetCode)))
        binding.spinnerTarget.onItemSelectedListener = simpleListener { pos ->
            if (prefs.targetCode != targets[pos].code) prefs.targetCode = targets[pos].code
            refreshModelStatus()
        }
    }

    private fun setupModeOptions() {
        binding.modeGroup.check(
            if (prefs.mode == TranslateMode.SUBTITLE) R.id.modeSubtitle else R.id.modeOverlay
        )
        binding.subtitleOptions.visibility =
            if (prefs.mode == TranslateMode.SUBTITLE) View.VISIBLE else View.GONE
        binding.modeGroup.setOnCheckedChangeListener { _, id ->
            val mode = if (id == R.id.modeSubtitle) TranslateMode.SUBTITLE else TranslateMode.OVERLAY
            prefs.mode = mode
            binding.subtitleOptions.visibility =
                if (mode == TranslateMode.SUBTITLE) View.VISIBLE else View.GONE
        }

        val seconds = (prefs.intervalMs / 500L * 0.5f).coerceIn(0.5f, 5f)
        binding.sliderInterval.value = seconds
        updateIntervalLabel(seconds)
        binding.sliderInterval.addOnChangeListener { _, value, fromUser ->
            updateIntervalLabel(value)
            if (fromUser) prefs.intervalMs = (value * 1000).toLong()
        }

        binding.switchOnline.isChecked = prefs.onlineTranslate
        binding.switchOnline.setOnCheckedChangeListener { _, checked -> prefs.onlineTranslate = checked }

        binding.switchOriginal.isChecked = prefs.showOriginal
        binding.switchOriginal.setOnCheckedChangeListener { _, checked -> prefs.showOriginal = checked }
    }

    private fun updateIntervalLabel(seconds: Float) {
        binding.txtInterval.text = "Quét màn hình mỗi %.1f giây".format(seconds)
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
            binding.txtModelStatus.text = if (missing.isEmpty()) {
                "✓ Gói ngôn ngữ đã sẵn sàng – có thể dịch ngoại tuyến"
            } else {
                "Chưa tải: " + missing.joinToString { Languages.displayName(it) } +
                    " (sẽ tự tải khi dịch lần đầu)"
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
        binding.txtModelStatus.text = "Đang tải… (khoảng 30MB mỗi ngôn ngữ)"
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

    private fun simpleListener(onSelect: (Int) -> Unit) = object : AdapterView.OnItemSelectedListener {
        override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) =
            onSelect(position)

        override fun onNothingSelected(parent: AdapterView<*>?) = Unit
    }
}
