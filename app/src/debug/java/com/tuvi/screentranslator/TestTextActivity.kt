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
        root.addView(text("Daily Rewards", 26f, bold = true, top = 0))
        root.addView(text("Log in every day to collect free gems and unlock exclusive characters. Rewards reset at midnight, so don't forget to come back tomorrow!", 16f))
        for (item in listOf("Settings", "Notifications", "Privacy and security", "Help and feedback", "About this app")) {
            root.addView(text(item, 17f, top = 14))
        }
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER }
        for (b in listOf("Cancel", "Continue", "Skip")) {
            row.addView(Button(this).apply { text = b; isAllCaps = false })
        }
        root.addView(row)
        root.addView(text("Player123: Are you ready for the next round?", 15f))
        root.addView(text("Moonlight: Wait, I need to upgrade my sword first.", 15f, top = 6))
        root.addView(text("Your inventory is full. Sell or discard some items to make room for new equipment.", 15f))
        setContentView(ScrollView(this).apply { addView(root) })
    }
}
