package com.tuvi.screentranslator

import android.app.Activity
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

/** Màn hình chữ tiếng Anh nhiều kiểu bố cục – dùng để kiểm thử dịch trên máy ảo. */
class TestTextActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val d = resources.displayMetrics.density
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding((20 * d).toInt(), (40 * d).toInt(), (20 * d).toInt(), (20 * d).toInt())
            setBackgroundColor(Color.WHITE)
        }
        fun text(t: String, size: Float, bold: Boolean = false, top: Int = 12) = TextView(this).apply {
            text = t
            textSize = size
            setTextColor(Color.BLACK)
            if (bold) setTypeface(typeface, android.graphics.Typeface.BOLD)
            setPadding(0, (top * d).toInt(), 0, 0)
        }
        val ja = intent.getStringExtra("lang") == "ja"
        val c = if (ja) Content(
            "デイリーボーナス",
            "毎日ログインして無料のジェムを集め、限定キャラクターを手に入れよう。報酬は深夜にリセットされるので、明日も忘れずに戻ってきてね！",
            listOf("設定", "お知らせ", "プライバシーとセキュリティ", "ヘルプとフィードバック", "このアプリについて"),
            listOf("キャンセル", "続ける", "スキップ"),
            listOf("プレイヤー123：次のラウンドの準備はできた？", "ムーンライト：待って、先に剣を強化しないと。"),
            "持ち物がいっぱいです。新しい装備のためにアイテムを売却または破棄してください。",
        ) else Content(
            "Daily Rewards",
            "Log in every day to collect free gems and unlock exclusive characters. Rewards reset at midnight, so don't forget to come back tomorrow!",
            listOf("Settings", "Notifications", "Privacy and security", "Help and feedback", "About this app"),
            listOf("Cancel", "Continue", "Skip"),
            listOf("Player123: Are you ready for the next round?", "Moonlight: Wait, I need to upgrade my sword first."),
            "Your inventory is full. Sell or discard some items to make room for new equipment.",
        )
        root.addView(text(c.title, 26f, bold = true, top = 0))
        root.addView(text(c.body, 16f))
        for (item in c.menu) {
            root.addView(text(item, 17f, top = 14))
        }
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER }
        for (b in c.buttons) {
            row.addView(Button(this).apply { text = b; isAllCaps = false })
        }
        root.addView(row)
        root.addView(text(c.chat[0], 15f))
        root.addView(text(c.chat[1], 15f, top = 6))
        root.addView(text(c.footer, 15f))
        setContentView(ScrollView(this).apply { addView(root) })
    }

    private class Content(
        val title: String,
        val body: String,
        val menu: List<String>,
        val buttons: List<String>,
        val chat: List<String>,
        val footer: String,
    )
}
