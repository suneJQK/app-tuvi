package com.tuvi.screentranslator

import android.content.Context
import android.text.Editable
import android.text.TextWatcher
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.BaseAdapter
import android.widget.ImageView
import android.widget.ListView
import android.widget.TextView
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.textfield.TextInputEditText

/**
 * Hộp thoại chọn ngôn ngữ có ô tìm kiếm (không cần gõ dấu, tìm được cả theo tên tiếng Anh / mã),
 * chia nhóm "Phổ biến" và "Tất cả ngôn ngữ".
 */
object LanguagePicker {

    data class Option(val code: String?, val label: String, val hint: String)

    private sealed class Row {
        data class Header(val title: String) : Row()
        data class Item(val option: Option) : Row()
    }

    fun show(
        context: Context,
        title: String,
        options: List<Option>,
        selected: String?,
        popularCount: Int,
        onPick: (Option) -> Unit,
    ) {
        val inflater = LayoutInflater.from(context)
        val root = inflater.inflate(R.layout.dialog_language_picker, null)
        val list = root.findViewById<ListView>(R.id.languageList)
        val search = root.findViewById<TextInputEditText>(R.id.searchInput)
        val empty = root.findViewById<TextView>(R.id.emptyText)

        val index = options.map { o ->
            o to Languages.normalize("${o.label} ${o.hint} ${o.code.orEmpty()}")
        }

        var rows: List<Row> = emptyList()
        val adapter = object : BaseAdapter() {
            override fun getCount() = rows.size
            override fun getItem(position: Int): Any = rows[position]
            override fun getItemId(position: Int) = position.toLong()
            override fun getViewTypeCount() = 2
            override fun getItemViewType(position: Int) = if (rows[position] is Row.Header) 0 else 1
            override fun isEnabled(position: Int) = rows[position] is Row.Item
            override fun areAllItemsEnabled() = false

            override fun getView(position: Int, convertView: View?, parent: ViewGroup): View {
                return when (val row = rows[position]) {
                    is Row.Header -> {
                        val v = (convertView ?: inflater.inflate(R.layout.item_language_header, parent, false)) as TextView
                        v.text = row.title
                        v
                    }
                    is Row.Item -> {
                        val v = convertView ?: inflater.inflate(R.layout.item_language, parent, false)
                        val o = row.option
                        v.findViewById<TextView>(R.id.langName).text = o.label
                        v.findViewById<TextView>(R.id.langHint).apply {
                            text = o.hint
                            visibility = if (o.hint.isBlank()) View.GONE else View.VISIBLE
                        }
                        v.findViewById<ImageView>(R.id.langCheck).visibility =
                            if (o.code == selected) View.VISIBLE else View.INVISIBLE
                        v
                    }
                }
            }
        }

        fun rebuild(query: String) {
            val q = Languages.normalize(query.trim())
            rows = if (q.isEmpty()) {
                val top = options.take(popularCount)
                val rest = options.drop(popularCount)
                buildList {
                    if (top.isNotEmpty()) {
                        add(Row.Header("Phổ biến"))
                        top.forEach { add(Row.Item(it)) }
                    }
                    if (rest.isNotEmpty()) {
                        add(Row.Header("Tất cả ngôn ngữ"))
                        rest.forEach { add(Row.Item(it)) }
                    }
                }
            } else {
                val words = q.split(' ').filter { it.isNotEmpty() }
                index.filter { (_, text) -> words.all { text.contains(it) } }
                    // Tên bắt đầu bằng từ khoá được xếp trước
                    .sortedBy { (o, _) ->
                        val name = Languages.normalize(o.label).removePrefix("tieng ")
                        if (name.startsWith(q.removePrefix("tieng "))) 0 else 1
                    }
                    .map { Row.Item(it.first) }
            }
            empty.visibility = if (rows.isEmpty()) View.VISIBLE else View.GONE
            list.visibility = if (rows.isEmpty()) View.GONE else View.VISIBLE
            adapter.notifyDataSetChanged()
        }

        list.adapter = adapter
        rebuild("")

        val dialog = MaterialAlertDialogBuilder(context)
            .setTitle(title)
            .setView(root)
            .setNegativeButton("Đóng", null)
            .create()

        list.setOnItemClickListener { _, _, position, _ ->
            val row = rows.getOrNull(position) as? Row.Item ?: return@setOnItemClickListener
            onPick(row.option)
            dialog.dismiss()
        }
        search.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
            override fun afterTextChanged(s: Editable?) = rebuild(s?.toString().orEmpty())
        })

        // Không tự bật bàn phím khi mở; bàn phím chỉ hiện khi người dùng chạm ô tìm kiếm
        dialog.window?.setSoftInputMode(
            WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN or
                WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
        )
        dialog.show()
        list.requestFocus()
        // Cuộn tới ngôn ngữ đang chọn
        val pos = rows.indexOfFirst { it is Row.Item && it.option.code == selected }
        if (pos > 3) list.setSelection(pos - 2)
    }
}
