// Hàm dựng HTML thuần từ kết quả engine. Mọi chuỗi đưa vào HTML đều đi qua esc().
import { matchNamPhai } from "./nam-phai.js";
import { namPhaiPageLink, renderNamPhaiNote } from "./nam-phai-source.js";

export const CHI = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];
export const GIO_LABEL = ["23–01", "01–03", "03–05", "05–07", "07–09", "09–11", "11–13", "13–15", "15–17", "17–19", "19–21", "21–23"];
const THU_LABEL = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const ELEMENT_CLASS = { "Kim": "el-kim", "Mộc": "el-moc", "Thủy": "el-thuy", "Hỏa": "el-hoa", "Thổ": "el-tho" };
// Nhãn hạn trên ô cung viết tắt cho gọn cột: L.năm / L.tháng / L.ngày / L.giờ.
// Dải hạn phía trên bàn số vẫn dùng tên đầy đủ.
const TAG = {
  dai_van: { abbr: "ĐV", title: "Đại vận hiện tại" },
  luu_nien_dai_van: { abbr: "LNĐV", title: "Lưu niên Đại vận" },
  tieu_van: { abbr: "T.vận", title: "Tiểu vận" },
  luu_nien_nam: { abbr: "L.năm", title: "Lưu niên (Chi năm)" },
  luu_nguyet: { abbr: "L.tháng", title: "Lưu nguyệt (tháng âm)" },
  luu_nhat: { abbr: "L.ngày", title: "Lưu nhật (ngày xem)" },
  luu_thoi: { abbr: "L.giờ", title: "Lưu thời (giờ xem)" },
};
// Trạng thái sao trong ô cung viết tắt M/V/Đ/B/H; tên đầy đủ nằm ở title và chú giải.
const DAC_ABBR = { "Miếu": "M", "Vượng": "V", "Đắc": "Đ", "Bình": "B", "Bình hòa": "B", "Hãm": "H" };
const dacAbbr = (value) => DAC_ABBR[String(value || "").trim()] || (String(value || "").trim().slice(0, 1) || "");

export function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

const dacLabel = (star) => (star.dac_tinh ? `<span class="dac">(${esc(star.dac_tinh)})</span>` : "");
const palaceByName = (result, name) => result.palaces.find((p) => p.cung === name);
const pad = (n) => String(n).padStart(2, "0");
const isoDate = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

function viewDateText(result) {
  const v = result.chart.viewing || {};
  if (!v.day || !v.month) return `năm ${v.year ?? "—"}`;
  return `${pad(v.day)}/${pad(v.month)}/${v.year}`;
}

/** Tên cung đang chịu từng lớp hạn cho năm xem (dùng để gắn nhãn lên bàn số). */
export function hanTags(result) {
  const year = result.chart.viewing?.year;
  const row = (result.van.rows || []).find((r) => r.nam === year) || {};
  const han = result.han || {};
  const dv = result.van.dai_van_hien_tai;
  const dvPalace = dv ? result.palaces.find((p) => p.cung_so === dv.cung_so) : null;
  return {
    dai_van: dvPalace?.cung,
    luu_nien_dai_van: row.luu_nien_dai_van?.cung,
    tieu_van: row.tieu_van?.cung || han.tieu_van?.cung,
    luu_nien_nam: row.luu_nien_nam?.cung || han.luu_nien?.cung_nam_ten,
    luu_nguyet: han.luu_nguyet?.cung_ten,
    luu_nhat: han.luu_nhat?.cung_ten,
    luu_thoi: han.luu_thoi?.cung_ten,
  };
}

export function renderSummary(result) {
  const s = result.summary;
  const items = [
    ["Họ tên", s.ten],
    ["Năm sinh (Can Chi)", s.can_chi_nam],
    ["Bản mệnh", s.ban_menh],
    ["Cục", s.ten_cuc],
    ["Mệnh chủ / Thân chủ", `${s.menh_chu} / ${s.than_chu}`],
    ["Âm dương · Ngũ hành", `${s.am_duong_menh} · ${s.sinh_khac}`],
    ["Cung Mệnh", s.cung_menh],
    ["Cung Thân", s.cung_than],
    ["Số sao", `${s.so_sao} sao`],
    ["Lịch", result.chart.input?.lich || ""],
  ];
  return `<h2>Tóm tắt lá số</h2><div class="summary">${items
    .map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v || "—")}</b></div>`).join("")}</div>`;
}

/** Dải vận hạn đặt ngay trên bàn số: tên cung đang chịu từng lớp hạn. */
export function renderHanStrip(result) {
  const v = result.van || {};
  const h = result.han || {};
  const year = result.chart.viewing?.year;
  const row = (v.rows || []).find((r) => r.nam === year) || {};
  const dv = v.dai_van_hien_tai;
  const dvName = dv ? (dv.cung || palaceNameBySo(result, dv.cung_so)) : null;
  const items = [
    ["dai_van", dvName, dv ? `${dv.tuoi_bat_dau}–${dv.tuoi_ket_thuc} tuổi` : ""],
    ["luu_nien_dai_van", row.luu_nien_dai_van?.cung, ""],
    ["tieu_van", row.tieu_van?.cung || h.tieu_van?.cung, ""],
    ["luu_nien_nam", row.luu_nien_nam?.cung || h.luu_nien?.cung_nam_ten, row.luu_nien_nam?.can_chi || ""],
    ["luu_nguyet", h.luu_nguyet?.cung_ten, h.luu_nguyet ? `tháng ${h.luu_nguyet.thang_am}` : ""],
    ["luu_nhat", h.luu_nhat?.cung_ten, h.luu_nhat ? `ngày ${h.luu_nhat.ngay_am}` : ""],
    ["luu_thoi", h.luu_thoi?.cung_ten, h.luu_thoi?.gio ? `giờ ${h.luu_thoi.gio}${result.chart.viewing?.gio_tu_dong ? " · tự động" : ""}` : ""],
  ];
  const view = result.chart.viewing || {};
  return `<div class="han-strip">
      <div class="han-head"><span>Hạn đang xem · ${esc(viewDateText(result))}</span><small>năm ${esc(year)}${h.luu_nhat?.can_chi ? ` · ${esc(h.luu_nhat.can_chi)}` : ""}</small></div>
      <div class="han-chips">${items.map(([k, name, sub]) =>
        `<span class="han-chip ${name ? "" : "empty"}" title="${esc(TAG[k].title)}"><b>${esc(TAG[k].abbr)}</b> ${esc(name || "—")}${sub ? ` <small>${esc(sub)}</small>` : ""}</span>`).join("")}</div>
    </div>`;
}

/** Dải liệt kê rõ ràng: 12 tháng âm (Lưu nguyệt) và các ngày âm của tháng xem (Lưu nhật). */
export function renderLuuDai(result) {
  const h = result.han || {};
  if (!h.luu_nguyet) return "";
  const ln = h.luu_nguyet;
  const months = ln.bang.map((r) => `
      <div class="luu-chip ${r.thang_am === ln.thang_am ? "cur" : ""}">
        <b>Tháng ${r.thang_am}</b><span>${esc(r.cung_ten)} · ${esc(r.dia_chi)}</span>
      </div>`).join("");
  const days = (h.luu_nhat?.bang || []).map((r) => `
      <span class="day-chip ${r.ngay_am === h.luu_nhat.ngay_am ? "cur" : ""}" title="${esc(r.duong)} · ${esc(r.cung_ten)}">${r.ngay_am}</span>`).join("");
  return `<div class="luu-dai">
      <div class="han-head">Lưu nguyệt · 12 tháng âm ${esc(ln.nam_am)} (tô sáng: tháng đang xem)</div>
      <div class="luu-grid">${months}</div>
      <div class="han-head" style="margin-top:8px">Lưu nhật · ngày âm ${esc(h.luu_nhat?.ngay_am)} của tháng ${esc(ln.thang_am)} (tô sáng: ngày đang xem)</div>
      <div class="day-grid">${days}</div>
    </div>`;
}

/** Gom Lưu nguyệt (tháng âm), Lưu nhật (ngày âm), Lưu thời (giờ) theo tên cung để gắn lên từng ô. */
export function luuMarksByCung(result) {
  const h = result.han || {};
  const marks = {};
  const put = (cung, kind, item) => {
    if (!cung) return;
    (marks[cung] ||= { thang: [], ngay: [], gio: [] })[kind].push(item);
  };
  (h.luu_nguyet?.bang || []).forEach((r) => put(r.cung_ten, "thang", { n: r.thang_am, cur: r.thang_am === h.luu_nguyet.thang_am }));
  (h.luu_nhat?.bang || []).forEach((r) => put(r.cung_ten, "ngay", { n: r.ngay_am, cur: r.ngay_am === h.luu_nhat.ngay_am }));
  (h.luu_thoi?.bang || []).forEach((r) => put(r.cung_ten, "gio", { n: r.gio, cur: r.gio_so === h.luu_thoi.gio_so }));
  return marks;
}

function luuLine(m) {
  if (!m) return "";
  const part = (label, title, items, fmt) => items.length
    ? `<span title="${esc(title)}">${label} ${items.map((i) => `<b class="${i.cur ? "cur" : ""}">${esc(fmt(i))}</b>`).join(" ")}</span>` : "";
  const gio = m.gio.length
    ? `<span class="luu-thoi" title="Lưu thời (giờ xem)">G ${m.gio.map((i) => `<b class="${i.cur ? "cur" : ""}">${esc(String(i.n).toLocaleUpperCase("vi-VN"))}</b>`).join(" ")}</span>` : "";
  const body = `${part("T", "Lưu nguyệt theo tháng âm", m.thang, (i) => i.n)}${part("N", "Lưu nhật theo ngày âm", m.ngay, (i) => i.n)}${gio}`;
  if (!body) return "";
  return `<div class="luu-line"><b class="lhn" title="Lưu hạn: T tháng · N ngày · G giờ">L.hạn</b>${body}</div>`;
}

/**
 * Ô cung chia thành 5 khu vực cố định, mỗi khu vực luôn nằm ở đúng một dòng:
 *   1. đầu ô  – Can.Chi · Tên cung · tuổi ĐV
 *   2. nhãn    – Tuần/Triệt và các lớp hạn (ĐV, LNĐV, Tiểu vận, Lưu niên…)
 *   3. sao     – chính tinh rồi hai cột sao tốt/hung
 *   4. lưu     – số tháng/ngày âm và giờ đang rơi vào cung
 *   5. chân ô  – ĐV … · Tràng sinh · Tiểu vận
 * Khu vực 2–4 luôn được giữ chỗ kể cả khi trống, nhờ vậy các dòng thông tin
 * thẳng hàng giữa các ô thay vì nhảy lên/xuống theo nội dung từng cung.
 */
function renderCell(p, tags, selected, marks = {}, boundaryMarks = []) {
  const row = p.vi_tri?.row ?? 1;
  const col = p.vi_tri?.column ?? 1;
  const order = ((Number(p.cung_so) - 2 + 12) % 12) + 1;     // bố cục điện thoại (Mệnh đứng đầu)
  const stars = p.sao || { chinh: p.chinh_tinh, tot: p.phu_tinh.filter((x) => x.kind !== "hung"), hung: p.phu_tinh.filter((x) => x.kind === "hung"), trang_sinh: p.trang_sinh };
  const hanKeys = Object.entries(tags).filter(([, c]) => c === p.cung).map(([k]) => k);
  const el = (name) => ELEMENT_CLASS[name] || "";
  const starLine = (st, cls) => {
    const dac = st.dac_tinh
      ? `<i class="dac" title="${esc(st.dac_tinh)}">${esc(dacAbbr(st.dac_tinh))}</i>` : "";
    return `<div class="${cls} ${el(st.ngu_hanh)}"><span class="sc-name" title="${esc(st.ten)}">${esc(st.ten)}</span>${dac}</div>`;
  };
  const empty = stars.chinh.length === 0 ? `<div class="sc-empty">Vô chính diệu</div>` : "";
  const starPairs = Array.from({ length: Math.max(stars.tot.length, stars.hung.length) }, (_, i) =>
    `<div class="sc-pair"><div class="col-tot">${stars.tot[i] ? starLine(stars.tot[i], "sc") : ""}</div><div class="col-hung">${stars.hung[i] ? starLine(stars.hung[i], "sc") : ""}</div></div>`
  ).join("");
  const chi = (p.can_chi || "").trim();
  const can = chi.length > 1 ? chi.split(" ")[0] : "";
  const tenChi = p.dia_chi || chi;
  const boundary = boundaryMarks.map(({ kind, edge }) =>
    `<span class="boundary-mark ${kind} ${edge}" title="${kind === "tuan" ? "Tuần" : "Triệt"} ảnh hưởng hai cung">${kind === "tuan" ? "Tuần" : "Triệt"}</span>`
  ).join("");
  // Nhãn hạn nằm riêng trên dòng thứ hai, không chen vào chân ô.
  const hanLabels = hanKeys
    .map((k) => `<span class="han-tag" title="${esc(TAG[k].title)}">${esc(TAG[k].abbr)}</span>`)
    .join("");
  const dvRange = p.dai_van != null ? `ĐV ${p.dai_van}–${p.dai_van + 9}` : "ĐV —";
  return `<div class="cell ${p.cung === selected ? "selected" : ""} ${hanKeys.length ? "dang-han" : ""}" style="grid-row:${row};grid-column:${col};order:${order}"
        role="button" tabindex="0" data-cung="${esc(p.cung)}" aria-label="Cung ${esc(p.cung)} ${esc(tenChi)}">
      <div class="cell-top"><span class="c-canchi">${esc(can)}.${esc(tenChi)}</span>
        <span class="c-name">${esc(p.cung)}${p.than_cu ? " <small>‹Thân›</small>" : ""}</span>
        <span class="c-so" title="Tuổi bắt đầu đại vận">${esc(p.dai_van ?? "")}</span>${boundary}</div>
      <div class="cell-tags">${hanLabels}</div>
      <div class="cell-stars">
        ${stars.chinh.map((x) => starLine(x, "sc sc-chinh")).join("")}${empty}
        ${stars.tot.length || stars.hung.length ? `<div class="sc-cols">${starPairs}</div>` : ""}
      </div>
      <div class="cell-luu">${luuLine(marks[p.cung])}</div>
      <div class="cell-foot2">
        <span class="f-dv" title="Đại vận">${esc(dvRange)}</span>
        <span class="f-trang" title="Tràng sinh">${esc(stars.trang_sinh || "—")}</span>
        <span class="f-ln" title="Tiểu vận">${esc(p.tieu_van_chi || "—")}</span>
      </div>
    </div>`;
}

export function renderBoard(result, selected) {
  const tags = hanTags(result);
  const marks = luuMarksByCung(result);
  const boundaryByPalace = new Map();
  for (const kind of ["tuan", "triet"]) {
    const affected = result.palaces.filter((p) => p[kind] && p.vi_tri);
    let placed = false;
    for (let i = 0; i < affected.length && !placed; i++) {
      for (let j = i + 1; j < affected.length; j++) {
        const a = affected[i], b = affected[j];
        const dr = b.vi_tri.row - a.vi_tri.row;
        const dc = b.vi_tri.column - a.vi_tri.column;
        if (Math.abs(dr) + Math.abs(dc) !== 1) continue;
        const anchor = dr < 0 || (dr === 0 && dc < 0) ? b : a;
        const other = anchor === a ? b : a;
        const edge = other.vi_tri.column > anchor.vi_tri.column ? "right"
          : other.vi_tri.column < anchor.vi_tri.column ? "left"
          : other.vi_tri.row > anchor.vi_tri.row ? "bottom" : "top";
        const list = boundaryByPalace.get(anchor.cung) || [];
        list.push({ kind, edge });
        boundaryByPalace.set(anchor.cung, list);
        placed = true;
        break;
      }
    }
  }
  const cells = result.palaces.map((p) => renderCell(p, tags, selected, marks,
    boundaryByPalace.get(p.cung) || [])).join("");
  const center = selected ? renderPalaceCenter(result, selected) : renderSummaryCenter(result);
  return cells + center;
}

const NGU_HANH_CHIP = [["Kim", "Kim"], ["Mộc", "Mộc"], ["Thủy", "Thủy"], ["Hỏa", "Hỏa"], ["Thổ", "Thổ"]];

/** Ô giữa: bảng thông tin lá số theo mẫu (Họ tên, Năm, Tháng, Ngày, Giờ, Năm xem, Âm dương, Bản mệnh…). */
export function renderSummaryCenter(result) {
  const s = result.summary;
  const b = result.birth || {};
  const v = result.chart.viewing || {};
  const h = result.han || {};
  const am = b.am_lich || {};
  const sun = b.duong_lich ? { d: b.ngay, m: b.thang } : { d: b.duong_lich_ngay?.ngay, m: b.duong_lich_ngay?.thang };
  const lunar = { d: am.ngay, m: am.thang };
  const row = (k, v2) => `<tr><th>${esc(k)}</th><td>${esc(v2 || "—")}</td></tr>`;
  const gioText = `${b.gio_sinh || "—"}${b.gio_sinh_khoang ? ` (${b.gio_sinh_khoang})` : ""}`;
  const namXem = `${v.year || ""}${h.luu_nhat?.ngay_am ? ` · ${h.luu_nhat.ngay_am}/${h.luu_nhat.thang_am}${h.luu_nhat.thang_nhuan ? " nhuận" : ""} ÂL` : ""}`;
  return `<div class="center center-info">
      <div class="ci-title">Lá số Tử Vi</div>
      <table class="ci-table">
        <tr><th>Họ tên</th><td>${esc(s.ten && s.ten !== "—" ? s.ten : "—")}</td></tr>
        <tr><th>Năm</th><td>${esc(b.duong_lich_ngay?.nam || b.nam || "")} DL${am.nam && am.nam !== b.duong_lich_ngay?.nam ? ` (${esc(am.nam)} AL)` : ""} <span class="ci-sub">${esc(s.can_chi_nam)}</span></td></tr>
        <tr><th>Tháng</th><td>${esc(String(sun.m || ""))}${lunar.m ? ` (${esc(lunar.m)}${am.nhuan ? " nhuận" : ""})` : ""} <span class="ci-sub">${esc(b.can_chi_thang || "")}</span></td></tr>
        <tr><th>Ngày</th><td>${esc(String(sun.d || ""))}${lunar.d ? ` (${esc(lunar.d)})` : ""} <span class="ci-sub">${esc(b.can_chi_ngay || "")}</span></td></tr>
        <tr><th>Giờ</th><td>${esc(gioText)}</td></tr>
        <tr><th>Năm xem</th><td>${esc(namXem)}${v.year ? `, ${esc(result.van?.tuoi ?? "")} tuổi` : ""}</td></tr>
        ${row("Âm dương", s.am_duong_nam_sinh)}
        <tr><th>Bản mệnh</th><td>${esc(s.ban_menh)} <span class="ci-sub">(${esc(s.ten_cuc)})</span></td></tr>
        ${row("Cân lượng", s.can_luong)}
        ${row("Chủ mệnh", s.menh_chu)}
        ${row("Chủ thân", s.than_chu)}
        ${row("Lai nhân cung", s.lai_nhan_cung)}
      </table>
      <div class="ci-han">
        <div><span>Lưu nguyệt</span><b>${esc(h.luu_nguyet?.cung_ten || "—")}</b><i>tháng ${esc(h.luu_nguyet?.thang_am ?? "—")}</i></div>
        <div><span>Lưu nhật</span><b>${esc(h.luu_nhat?.cung_ten || "—")}</b><i>ngày ${esc(h.luu_nhat?.ngay_am ?? "—")}</i></div>
        <div><span>Lưu thời</span><b>${esc(h.luu_thoi?.cung_ten || "—")}</b><i>${esc(h.luu_thoi?.gio_label || "chưa chọn giờ")}${v.gio_tu_dong ? " · tự động" : ""}</i></div>
      </div>
      <div class="ci-legend">${NGU_HANH_CHIP.map(([label, cls]) => `<span><i class="sq ${ELEMENT_CLASS[label]}"></i>${esc(label)}</span>`).join("")}</div>
      <div class="ci-hint">Chạm một cung để xem đầy đủ sao · ${esc(s.so_sao)} sao</div>
    </div>`;
}

/** Chú giải Tràng sinh / Miếu-Vượng-Đắc-Bình-Hãm (đặt dưới bàn số). */
export function renderBoardLegend() {
  return `<div class="board-legend">
      <span><b>M:</b> Miếu</span><span><b>V:</b> Vượng</span><span><b>Đ:</b> Đắc</span>
      <span><b>B:</b> Bình hòa</span><span><b>H:</b> Hãm</span>
      <span class="sep"></span>
      ${NGU_HANH_CHIP.map(([label, cls]) => `<span><i class="sq ${ELEMENT_CLASS[label] || ""}"></i>${esc(label)}</span>`).join("")}
      <span class="sep"></span>
      <span><i class="sq han"></i>Đang hạn</span>
      <span><b>L.hạn:</b> T tháng · N ngày · G giờ trong cung</span>
      <span><b>L.năm · L.tháng · L.ngày · L.giờ:</b> lớp lưu hạn</span>
    </div>`;
}

/** Diễn giải các bảng tra để người dùng kiểm tra kết quả trên lá số. */
export function renderBirthCalculation(result) {
  const s = result.summary || {}, b = result.birth || {};
  const w = s.can_luong_chi_tiet, l = s.lai_nhan_chi_tiet, am = b.am_lich || {};
  if (!w && !l) return "";
  const weight = w ? `<p>Cân lượng: năm ${esc(s.can_chi_nam)} <b>${esc(w.nam)} chỉ</b> +
      tháng ${esc(am.thang)}${am.nhuan ? " nhuận" : ""} âm <b>${esc(w.thang)} chỉ</b> +
      ngày ${esc(am.ngay)} âm <b>${esc(w.ngay)} chỉ</b> + giờ ${esc(b.gio_sinh)} <b>${esc(w.gio)} chỉ</b>
      = <b>${esc(w.tong_chi)} chỉ (${esc(w.text)})</b>. 10 chỉ = 1 lượng.</p>
      <p>Tháng nhuận dùng trọng số của tháng thường cùng số. Bảng tra: <a href="https://tracuutuvi.com/cach-tinh-can-luong-chi.html" target="_blank" rel="noopener noreferrer">Tra cứu Tử Vi</a>. Kết quả mang tính tham khảo và có thể khác giữa các bảng, trường phái.</p>` : "";
  const lai = l ? `<p>Lai nhân cung: Can năm sinh <b>${esc(l.can_nam)}</b> trùng Can của cung
      <b>${esc(l.cung)} (${esc(l.can_chi)})</b>, xét các cung từ Dần đến Hợi theo Ngũ Hổ Độn.</p>` : "";
  return `<details class="card birth-calculation"><summary>Cách tính Cân lượng và Lai nhân cung</summary>${weight}${lai}</details>`;
}

/** Ô giữa khi chạm một cung: đầy đủ sao + quan hệ cung. */
export function renderPalaceCenter(result, cungName) {
  const p = palaceByName(result, cungName);
  if (!p) return renderSummaryCenter(result);
  const rel = result.relations[cungName] || {};
  const stars = p.sao || { chinh: p.chinh_tinh, tot: p.phu_tinh.filter((x) => x.kind !== "hung"), hung: p.phu_tinh.filter((x) => x.kind === "hung"), trang_sinh: p.trang_sinh };
  const names = (list) => (list.length ? list.map((x) => `<span class="${ELEMENT_CLASS[x.ngu_hanh] || ""}">${esc(x.ten)}</span>`).join(" · ") : "Không có");
  const tags = hanTags(result);
  const hanNames = Object.entries(tags).filter(([, c]) => c === cungName).map(([k]) => TAG[k].title);
  const dvRange = p.dai_van != null ? `${p.dai_van}–${p.dai_van + 9} tuổi` : "—";
  const relText = (list) => (list || []).map((x) => `${esc(x.cung)} (${esc(x.dia_chi)})`).join(" · ") || "—";
  return `<div class="center center-palace">
      <div class="cp-head"><b class="${ELEMENT_CLASS[p.ngu_hanh] || ""}">${esc(p.cung)}</b><span>${esc(p.can_chi || p.dia_chi)}</span>
        <button type="button" class="btn small-btn" data-close aria-label="Đóng">Đóng</button></div>
      <table class="kv-table">
        <tr><th>Địa chi · Ngũ hành</th><td>${esc(p.dia_chi)} · ${esc(p.ngu_hanh)}</td></tr>
        <tr><th>Âm dương · Tràng sinh</th><td>${esc(p.am_duong_text || p.am_duong)} · ${esc(stars.trang_sinh || "—")}</td></tr>
        <tr><th>Đại vận · Tiểu vận</th><td>${esc(dvRange)} · ${esc(p.tieu_van_chi || "—")}</td></tr>
        <tr><th>Đang hạn</th><td>${esc(hanNames.join(", ") || "—")}</td></tr>
        <tr><th>Tam hợp · Xung</th><td>${relText(rel.tam_hop)} · ${relText(rel.xung_chieu)}</td></tr>
      </table>
      <div class="cp-sec"><b>Chính tinh:</b> ${p.chinh_tinh.length ? p.chinh_tinh.map((x) => `<span class="${ELEMENT_CLASS[x.ngu_hanh] || ""}">${esc(x.ten)}</span>${x.dac_tinh ? ` (${esc(x.dac_tinh)})` : ""}`).join(" · ") : "Vô chính diệu"}</div>
      <div class="cp-sec"><b>Sao tốt (${stars.tot.length}):</b> ${names(stars.tot)}</div>
      <div class="cp-sec"><b>Hung tinh (${stars.hung.length}):</b> ${names(stars.hung)}</div>
      <div class="cp-sec"><b>Nhị hợp:</b> ${relText(rel.nhi_hop)} · <b>Giáp:</b> ${relText(rel.giap_cung)}</div>
    </div>`;
}

export function renderPalaceDetail(result, cungName) {
  const p = palaceByName(result, cungName);
  if (!p) return `<div class="empty">Chọn một cung.</div>`;
  const rel = result.relations[cungName] || {};
  const relGroup = (title, list) => (list && list.length
    ? `<div class="rel-group"><h3>${esc(title)}</h3>${list.map((r) => `
        <div class="rel-item"><b>${esc(r.cung)}</b> <small>${esc(r.dia_chi)} · ${esc(r.can_chi)} · ${esc(r.ngu_hanh)}</small>
        <div class="small">${r.chinh_tinh.length ? esc(r.chinh_tinh.join(", ")) : "<span class='muted'>Không có chính tinh</span>"}</div></div>`).join("")}</div>`
    : "");
  const tags = hanTags(result);
  const hanNames = Object.entries(tags).filter(([, c]) => c === cungName).map(([k]) => TAG[k].title);
  const dvRange = p.dai_van != null ? `${p.dai_van}–${p.dai_van + 9} tuổi` : "—";
  return `
    <h2>Cung ${esc(p.cung)} · ${esc(p.can_chi || p.dia_chi)}</h2>
    <div class="detail-grid">
      <div class="kv">Địa chi: <b>${esc(p.dia_chi)}</b></div>
      <div class="kv">Ngũ hành: <b class="${ELEMENT_CLASS[p.ngu_hanh] || ""}">${esc(p.ngu_hanh)}</b></div>
      <div class="kv">Âm dương: <b>${esc(p.am_duong)}</b></div>
      <div class="kv">Tràng sinh: <b>${esc(p.trang_sinh || "—")}</b></div>
      <div class="kv">Đại vận: <b>${esc(dvRange)}</b></div>
      <div class="kv">Tiểu vận (Chi): <b>${esc(p.tieu_van_chi || "—")}</b></div>
      <div class="kv">Thân cư: <b>${p.than_cu ? "Có" : "Không"}</b> · Tuần: <b>${p.tuan ? "Có" : "Không"}</b> · Triệt: <b>${p.triet ? "Có" : "Không"}</b></div>
      <div class="kv">Đang hạn năm xem: <b>${esc(hanNames.join(", ") || "—")}</b></div>
    </div>
    <h3>Chính tinh</h3>
    ${p.chinh_tinh.length ? p.chinh_tinh.map((s) => `<div class="rel-item"><b>${esc(s.ten)}</b> ${dacLabel(s)} <small>${esc(s.ngu_hanh)}</small></div>`).join("") : "<div class='muted small'>Không có</div>"}
    <h3>Sao tốt</h3>
    <div class="small">${p.phu_tinh.filter((s) => s.kind !== "hung").map((s) => `${esc(s.ten)}${s.dac_tinh ? ` (${esc(s.dac_tinh)})` : ""}`).join(" · ") || "Không có"}</div>
    <h3>Hung tinh</h3>
    <div class="small">${p.phu_tinh.filter((s) => s.kind === "hung").map((s) => esc(s.ten)).join(" · ") || "Không có"}</div>
    <h3>Quan hệ cung (suy từ Địa Chi)</h3>
    ${relGroup("Tam Hợp", rel.tam_hop)}${relGroup("Xung Chiếu", rel.xung_chieu)}${relGroup("Nhị Hợp", rel.nhi_hop)}${relGroup("Giáp Cung", rel.giap_cung)}
  `;
}

export function renderHanCards(result) {
  const v = result.van;
  const h = result.han || {};
  const year = result.chart.viewing?.year;
  const row = (v.rows || []).find((r) => r.nam === year) || {};
  const dv = v.dai_van_hien_tai;
  const card = (label, main, sub = "") => `<div class="han-item"><span>${esc(label)}</span><b>${esc(main || "—")}</b>${sub ? `<div class="sub">${esc(sub)}</div>` : ""}</div>`;
  const dq = h.dau_quan;
  const ln = h.luu_nguyet;
  const lh = h.luu_nhat;
  const lt = h.luu_thoi;
  const view = result.chart.viewing || {};
  const hasLunar = !!ln;
  return `
    <h2>Hạn tại thời điểm xem</h2>
    <div class="small muted" style="margin-bottom:8px">Dương lịch ${esc(view.day ?? "—")}/${esc(view.month ?? "—")}/${esc(year)} · tuổi ${esc(v.tuoi ?? "—")}${hasLunar ? ` · âm lịch ${esc(lh.ngay_am)}/${esc(ln.thang_am)}/${esc(ln.nam_am)}${ln.thang_nhuan ? " nhuận" : ""}` : ""}${lh?.can_chi ? ` · ${esc(lh.can_chi)}` : ""}</div>
    <div class="han-cards">
      ${card("Đại vận", dv ? (dv.cung || palaceNameBySo(result, dv.cung_so)) : "—", dv ? `${dv.tuoi_bat_dau}–${dv.tuoi_ket_thuc} tuổi · ${v.huong_vong_van || ""}` : "")}
      ${card("Lưu niên Đại vận", row.luu_nien_dai_van?.cung, "Theo Đại vận hiện tại")}
      ${card("Tiểu vận", row.tieu_van?.cung || h.tieu_van?.cung, "Theo Chi năm xem")}
      ${card("Lưu niên năm", row.luu_nien_nam?.cung || h.luu_nien?.cung_nam_ten, row.luu_nien_nam?.can_chi ? `Năm ${row.luu_nien_nam.can_chi}` : "")}
      ${card("Đấu quân", dq?.cung_ten, dq ? `Tháng Giêng âm ${dq.nam_am} · ${dq.dia_chi}` : "")}
      ${card("Lưu nguyệt", ln?.cung_ten, ln ? `Tháng âm ${ln.thang_am} · ${ln.dia_chi}` : "")}
      ${card("Lưu nhật", lh?.cung_ten, lh ? `Ngày âm ${lh.ngay_am} · ${lh.dia_chi}` : "")}
      ${card("Lưu thời", lt?.cung_ten, lt?.gio_label ? `Giờ ${lt.gio_label}` : (lt?.gio ? `Giờ ${lt.gio}` : "Chọn giờ xem để xác định"))}
    </div>`;
}

/** Bảng hạn giờ (Lưu thời): 12 canh giờ, Can Chi giờ, cung hạn. Chạm để chọn giờ xem. */
export function renderHanGio(result) {
  const h = result.han || {};
  const lt = h.luu_thoi;
  const lh = h.luu_nhat;
  if (!lt || !lt.bang?.length) {
    return `<div class="card empty">Chọn ngày xem ở tab Vận hạn để xem hạn giờ.</div>`;
  }
  const chips = lt.bang.map((r) => {
    const cur = lt.gio_so === r.gio_so;
    return `<button type="button" class="gio-chip ${cur ? "cur" : ""}" data-gio="${r.gio_so}"
        aria-pressed="${cur}" title="${esc(r.gio_label || r.gio)} · hạn tại cung ${esc(r.cung_ten || "—")}">
        <b>${esc(r.gio_label || r.gio)}</b>
        <span>${esc(r.gio)} · ${esc(GIO_LABEL[r.gio_so - 1])}</span>
        <em>${esc(r.cung_ten || "—")}</em>
      </button>`;
  }).join("");
  return `<div class="card han-gio-card">
      <div class="card-head">
        <h2>Hạn giờ · Lưu thời</h2>
        <span class="small muted">${esc(lh?.can_chi || "")} · ${esc(viewDateText(result))}</span>
      </div>
      <p class="hint" style="margin-top:0">Tý tại cung Lưu nhật${lh?.cung_ten ? ` (${esc(lh.cung_ten)})` : ""}, thuận mỗi canh giờ một cung. Giờ tự động lấy theo đồng hồ thiết bị cho ngày đang xem; chạm một canh giờ để chọn thủ công.</p>
      <div class="gio-grid">${chips}</div>
      <div class="gio-pick">
        <span>Chọn giờ xem:</span>
        <button type="button" class="btn small-btn" data-gio-auto aria-pressed="${!!result.chart.viewing?.gio_tu_dong}">Giờ thiết bị (tự động)</button>
        <select id="quick-gio" aria-label="Chọn giờ xem">
          <option value="">Không xem giờ</option>
          ${CHI.map((c, i) => `<option value="${i + 1}" ${lt.gio_so === i + 1 ? "selected" : ""}>${c} (${GIO_LABEL[i]})</option>`).join("")}
        </select>
      </div>
    </div>`;
}

/** Các bước tính hạn (Đấu quân → Lưu nguyệt → Lưu nhật → Lưu thời). */
export function renderCachTinh(result) {
  const steps = result.han?.cach_tinh || [];
  if (!steps.length) return "";
  const items = steps.map((s) => `
      <li><b>${esc(s.nhan)}</b><span>${esc(s.noi_dung)}</span></li>`).join("");
  return `<details class="card cach-tinh" ${result.han?.luu_thoi?.cung_ten ? "" : "open"}>
      <summary>Cách tính hạn ngày · hạn giờ (Đấu quân → Lưu thời)</summary>
      <ol class="step-list">${items}</ol>
      <p class="hint">Canh giờ: Tý 23–01, Sửu 01–03 … Hợi 21–23. Can giờ khởi theo Can ngày: Giáp/Kỷ → Giáp Tý; Ất/Canh → Bính Tý; Bính/Tân → Mậu Tý; Đinh/Nhâm → Canh Tý; Mậu/Quý → Nhâm Tý.</p>
    </details>`;
}

/** Lịch tháng để chọn "ngày hạn": ngày dương, ngày âm, Can Chi ngày. */
export function renderLichThang(result) {
  const lich = result.han?.lich_thang;
  if (!lich) return "";
  const sel = result.chart.viewing?.day;
  const selMonth = result.chart.viewing?.month;
  const head = THU_LABEL.map((t) => `<div class="cal-th">${t}</div>`).join("");
  const cells = lich.tuan.map((week) => week.map((d) => {
    if (!d) return `<div class="cal-cell blank"></div>`;
    const cur = d.ngay === sel && lich.thang === selMonth && lich.nam === (result.chart.viewing?.year || lich.nam);
    const classes = ["cal-cell", d.thu === 0 ? "sun" : "", d.tiet ? "tiet" : "", cur ? "cur" : ""].filter(Boolean).join(" ");
    const label = `${pad(d.ngay)}/${pad(lich.thang)}/${lich.nam} · âm ${d.am}/${d.thang_am}${d.thang_nhuan ? " nhuận" : ""} · ${d.can_chi}`;
    return `<button type="button" class="${classes}" data-ngay="${esc(d.duong)}" title="${esc(label)}">
        <b>${d.ngay}</b><span>${d.am}${d.thang_nhuan ? "ⁿ" : ""}</span>
      </button>`;
  }).join("")).join("");
  return `<div class="card lich-card">
      <div class="cal-nav">
        <button type="button" class="btn small-btn" data-thang="-1" aria-label="Tháng trước">‹</button>
        <b>Tháng ${lich.thang}/${lich.nam}</b>
        <button type="button" class="btn small-btn" data-thang="1" aria-label="Tháng sau">›</button>
        <button type="button" class="btn small-btn" id="btn-cal-today">Hôm nay</button>
      </div>
      <div class="cal-head">${head}</div>
      <div class="cal-grid">${cells}</div>
      <p class="hint">Số lớn: ngày dương · số nhỏ: ngày âm (ⁿ: tháng nhuận) · chạm để xem hạn ngày đó.</p>
    </div>`;
}

export function renderLuuBang(result) {
  const h = result.han || {};
  if (!h.luu_nguyet) return `<div class="card empty">Chọn ngày xem để xem bảng Lưu nguyệt, Lưu nhật, Lưu thời.</div>`;
  const ln = h.luu_nguyet, lh = h.luu_nhat, lt = h.luu_thoi;
  const tbl = (head, rows) => `<table><thead><tr>${head.map((x) => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>`;
  const thang = tbl(["Tháng âm", "Cung", "Địa Chi"], ln.bang.map((r) =>
    `<tr class="${r.thang_am === ln.thang_am ? "current" : ""}"><td>${r.thang_am}</td><td>${esc(r.cung_ten)}</td><td>${esc(r.dia_chi)}</td></tr>`).join(""));
  const ngay = tbl(["Ngày âm", "Dương lịch", "Cung"], lh.bang.map((r) =>
    `<tr class="${r.ngay_am === lh.ngay_am ? "current" : ""}"><td>${r.ngay_am}</td><td>${esc(r.duong)}</td><td>${esc(r.cung_ten)}</td></tr>`).join(""));
  const gio = tbl(["Canh giờ", "Khoảng giờ", "Cung hạn"], lt.bang.map((r) =>
    `<tr class="${r.gio_so === lt.gio_so ? "current" : ""}"><td>${esc(r.gio_label || r.gio)}</td><td>${esc(GIO_LABEL[r.gio_so - 1])}</td><td>${esc(r.cung_ten)}</td></tr>`).join(""));
  return `<div class="card table-card"><h2>Lưu nguyệt · 12 tháng âm ${esc(ln.nam_am)}</h2>${thang}
      <p class="hint">${esc(ln.phuong_phap)}</p></div>
    <div class="card table-card"><h2>Lưu nhật · ${esc(lh.so_ngay_trong_thang)} ngày tháng ${esc(lh.thang_am)}${lh.thang_nhuan ? " nhuận" : ""}</h2>${ngay}
      <p class="hint">${esc(lh.phuong_phap)}</p></div>
    <div class="card table-card"><h2>Lưu thời · hạn giờ ngày ${esc(lh.can_chi || viewDateText(result))}</h2>${gio}
      <p class="hint">${esc(lt.phuong_phap)}</p></div>`;
}

function palaceNameBySo(result, so) {
  return result.palaces.find((p) => p.cung_so === so)?.cung || "—";
}

export function renderVanTable(result) {
  const v = result.van;
  const year = result.chart.viewing?.year;
  const rows = (v.rows || []).map((r) => `
    <tr class="${r.nam === year ? "current" : ""}">
      <td>${esc(r.nam)}</td><td>${esc(r.tuoi)}</td>
      <td>${esc(r.luu_nien_dai_van?.cung || "—")}</td>
      <td>${esc(r.tieu_van?.cung || "—")}</td>
      <td>${esc(r.luu_nien_nam?.cung || "—")}<div class="small muted">${esc(r.luu_nien_nam?.can_chi || "")}</div></td>
    </tr>`).join("");
  return `<h2>Bảng 10 năm</h2>
    <table><thead><tr><th>Năm</th><th>Tuổi</th><th>Lưu niên Đại vận</th><th>Tiểu vận</th><th>Lưu niên năm</th></tr></thead>
    <tbody>${rows}</tbody></table>
    <p class="hint">Dòng được tô sáng là năm đang xem. Đại vận hiện tại: ${esc(v.dai_van_hien_tai ? (v.dai_van_hien_tai.cung || palaceNameBySo(result, v.dai_van_hien_tai.cung_so)) : "—")}.</p>`;
}

// ---------------------------------------------------------------- Cách cục

const TONE_CLASS = { ok: "ev-ok", muted: "ev-muted", bad: "ev-bad", info: "ev-info" };

function evidenceGroups(groups) {
  return (groups || []).map((g) => `
      <div class="ev-group">
        <div class="ev-title">${esc(g.title)}${g.note ? `<span>${esc(g.note)}</span>` : ""}</div>
        <ul class="ev-list">${(g.items || []).map((it) =>
          `<li class="${TONE_CLASS[it.tone] || "ev-info"}">${esc(it.text)}</li>`).join("")}</ul>
      </div>`).join("");
}

/** Tách văn bản luận giải dài thành các đoạn dễ đọc. */
function prose(text) {
  if (!text) return "";
  const blocks = String(text).split(/\n{1,}/).map((x) => x.trim()).filter(Boolean);
  return blocks.map((line) => `<p class="prose-line">${esc(line)}</p>`).join("");
}

/** Gộp các modifier cùng loại (engine trả mỗi cung một mục) thành một thẻ. */
function mergeModifiers(items) {
  const map = new Map();
  items.forEach((it) => {
    const key = `${it.rule_id}|${it.name}`;
    if (!map.has(key)) map.set(key, { ...it, gop: [] });
    const merged = map.get(key);
    const loc = (it.groups || []).find((g) => g.title === "Nơi có Lộc");
    const pha = (it.groups || []).find((g) => g.title === "Yếu tố phá cách");
    merged.gop.push({
      noi: (loc?.items || []).map((x) => x.text).join(", "),
      pha: (pha?.items || []).map((x) => x.text),
    });
  });
  return [...map.values()];
}

function cachCard(it) {
  const isModifier = it.kind === "modifier";
  const cat = it.category || (isModifier ? "Giảm cấp" : "Cách cục");
  const tagClass = cat.includes("Hung") || isModifier ? "tag-hung" : "tag-cat";
  const evidence = isModifier
    ? `<div class="ev-group"><div class="ev-title">Nơi phát sinh<span>${it.gop.length} vị trí</span></div>
        <ul class="ev-list">${it.gop.map((g) => `<li class="ev-info">${esc(g.noi || "—")}</li>`).join("")}</ul></div>
       <div class="ev-group"><div class="ev-title">Yếu tố phá cách<span>làm giảm độ tốt của Lộc</span></div>
        <ul class="ev-list">${it.gop.flatMap((g) => g.pha).map((t) => `<li class="ev-bad">${esc(t)}</li>`).join("")}</ul></div>`
    : evidenceGroups(it.groups);
  const more = [
    it.co_ca ? `<div class="prose"><h4>Cổ ca</h4>${prose(it.co_ca)}</div>` : "",
    it.binh_chu ? `<div class="prose"><h4>Bình chú</h4>${prose(it.binh_chu)}</div>` : "",
    it.uu_khuyet ? `<div class="prose"><h4>Ưu khuyết điểm</h4>${prose(it.uu_khuyet)}</div>` : "",
  ].join("");
  return `<article class="cach-card ${isModifier ? "modifier" : ""}">
      <header class="cach-head">
        <div>
          <h3>${esc(it.name)}</h3>
          <div class="cach-tags"><span class="cach-tag ${tagClass}">${esc(cat)}</span><span class="cach-rule">Rule ${esc(it.rule_id)}</span></div>
        </div>
        <span class="cach-count">${(it.groups || []).reduce((n, g) => n + (g.items?.length || 0), 0)} dữ kiện</span>
      </header>
      ${it.description ? `<p class="cach-desc">${esc(it.description)}</p>` : ""}
      <div class="evidence">${evidence || `<div class="ev-group"><div class="ev-title">Bằng chứng</div><ul class="ev-list"><li class="ev-muted">Không có dữ kiện chi tiết</li></ul></div>`}</div>
      ${more ? `<details class="cach-more"><summary>Luận giải chi tiết</summary>${more}</details>` : ""}
    </article>`;
}

function namPhaiCard(it) {
  const category = it.kind === "saying" ? "Câu phú" : "Cách cục";
  const evidence = [...it.evidence, ...(it.extraEvidence ? [it.extraEvidence] : [])];
  return `<article class="cach-card">
      <header class="cach-head"><div><h3>${esc(it.name)}</h3>
        <div class="cach-tags"><span class="cach-tag">${category} · Nam phái</span>
          ${it.period ? `<span class="cach-tag tag-review">Hạn ${esc(it.period)}</span>` : ""}
          <span class="cach-rule">Trang sách ${esc(it.printedPage)} · ${namPhaiPageLink(it.pdfPage)}</span>
        </div></div></header>
      <p class="cach-desc"><b>Điều kiện:</b> ${esc(it.condition)}</p>
      <div class="ev-group"><div class="ev-title">Sao và vị trí trên lá số</div>
        <ul class="ev-list">${evidence.map(e=>`<li class="ev-info">${esc(e)}</li>`).join("")}</ul></div>
      ${it.breaking ? `<div class="ev-group cach-break"><div class="ev-title">Dấu hiệu phá cách ${namPhaiPageLink(it.breaking.page)}</div>
        <ul class="ev-list">${it.breaking.evidence.map(e=>`<li class="ev-bad">${esc(e)}</li>`).join("")}</ul></div>` : ""}
      ${it.quote ? `<div class="prose"><h4>Câu phú / cổ ngữ · ${namPhaiPageLink(it.quotePage || it.pdfPage)}</h4><p class="prose-line">“${esc(it.quote)}”</p></div>` : ""}
      ${it.limitation ? `<p class="hint"><b>Chỉ xét cấu trúc:</b> ${renderNamPhaiNote(it.limitation)}</p>` : ""}
      <p class="hint">${renderNamPhaiNote(it.note)}</p>
    </article>`;
}

export function renderCach(result, filter = "all") {
  const matched = matchNamPhai(result), items = matched.items;
  const phrases = [...items.filter(x => x.quote), ...matched.sayings];
  const withBreaks = items.filter(it => it.breaking).length;
  const count = matched.error ? "Chưa đủ dữ liệu để đối chiếu" :
    `${items.length} tổ hợp thỏa điều kiện kiểm tra${withBreaks ? ` (${withBreaks} có dấu hiệu phá cách)` : ""} · ${phrases.length} câu phú thỏa điều kiện kiểm tra`;
  const bar = `<div class="cach-bar"><span>Nam phái: ${count}</span>
    <div class="chips">
      <button type="button" class="chip ${filter === "all" ? "active" : ""}" data-cach-filter="all">Cách cục Nam phái</button>
      <button type="button" class="chip ${filter === "phu" ? "active" : ""}" data-cach-filter="phu">Câu phú khớp</button>
      <button type="button" class="chip ${filter === "cu" ? "active" : ""}" data-cach-filter="cu">Bộ cũ (tham khảo)</button>
    </div></div>`;
  const disclaimer = `<div class="card hint">Đối chiếu <b>Mệnh Lý Thiên Cơ – Tử Vi Nam Phái</b>. Mỗi thẻ chỉ khớp nhánh đã lập trình, không xác nhận đã đủ toàn bộ điều kiện nhập cách hay phá cách. Dấu hiệu phá cách được ghi riêng khi có quy tắc. Sao Hóa lấy từ lá số gốc, không lấy bảng phi cung. Tên cách và câu phú là thuật ngữ cổ, không phải dự đoán chắc chắn.</div>`;
  if (filter === "cu") {
    const old = result.cach_cuc?.items || [];
    const legacy = [...old.filter(x => x.kind !== "modifier"), ...mergeModifiers(old.filter(x => x.kind === "modifier"))];
    return bar + `<div class="card hint">Bộ quy tắc cũ của ứng dụng, <b>chưa đối chiếu</b> với tài liệu Nam phái; không gộp vào số kết quả ở trên.</div>` +
      (legacy.length ? legacy.map(cachCard).join("") : `<div class="card empty">Không có kết quả từ bộ cũ.</div>`);
  }
  if (matched.error) return bar + disclaimer + `<div class="card empty">${esc(matched.error)}</div>`;
  const list = filter === "phu" ? phrases : [...items, ...matched.sayings];
  if (!list.length) return bar + disclaimer + `<div class="card empty">Không có mục khớp trong phần quy tắc đã đối chiếu; không có nghĩa là lá số không có cách cục khác.</div>`;
  return bar + disclaimer + list.map(namPhaiCard).join("");
}

// ---------------------------------------------------------------- tài liệu an sao

/** Gom tài liệu an sao theo hệ (Tử Vi tinh hệ, vòng Thái Tuế, Tứ Hóa…). */
export function groupAnSao(docs) {
  const groups = new Map();
  (docs || []).forEach((d) => {
    if (!groups.has(d.he)) groups.set(d.he, []);
    groups.get(d.he).push(d);
  });
  return [...groups.entries()].map(([he, items]) => ({ he, items }));
}

/** Bảng mục lục: chạm tên sao để xem cách an. */
export function renderAnSaoIndex(result, filter = "") {
  const docs = result.an_sao || [];
  if (!docs.length) return "";
  const q = filter.trim().toLowerCase();
  const groups = groupAnSao(docs).map((g) => ({
    he: g.he,
    items: g.items.filter((d) => !q || d.ten.toLowerCase().includes(q) || g.he.toLowerCase().includes(q)),
  })).filter((g) => g.items.length);
  if (!groups.length) return `<div class="card empty">Không có sao khớp “${esc(filter)}”.</div>`;
  return `<div class="card an-sao-index">
      <div class="card-head"><h2>Tài liệu an sao</h2>
        <span class="small muted">${docs.length} sao · chạm một sao để xem</span></div>
      <p class="hint" style="margin:4px 2px 0">Chọn một sao để xem nguyên tắc, công thức an sao và ví dụ tính trên lá số đang mở.</p>
      <input id="an-sao-search" class="search" type="search" value="${esc(filter)}" placeholder="Tìm sao (ví dụ: Tử vi, Lộc tồn, Hóa kỵ…)" />
      ${groups.map((g) => `
        <div class="as-group">
          <div class="as-he">${esc(g.he)}</div>
          <div class="as-chips">${g.items.map((d) => `<button type="button" class="as-chip" data-an-sao="${esc(d.ten)}"
              title="${esc(d.vi_tri_text)}">${esc(d.ten)}<small>${esc(d.vi_tri_text)}</small></button>`).join("")}</div>
        </div>`).join("")}
    </div>`;
}

/** Chi tiết cách an một sao: nguyên tắc, công thức, ví dụ trên lá số này, vị trí hiện tại. */
export function renderAnSaoDetail(result, ten) {
  const doc = (result.an_sao || []).find((d) => d.ten.toLowerCase() === String(ten || "").toLowerCase());
  if (!doc) return "";
  return `<div class="card an-sao-detail" id="an-sao-detail">
      <div class="card-head">
        <h2>Cách an sao ${esc(doc.ten)}</h2>
        <button type="button" class="btn small-btn" data-close-an-sao>Đóng</button>
      </div>
      <div class="as-tag">${esc(doc.he)}</div>
      <div class="as-sec"><b>Nguyên tắc</b><p>${esc(doc.nguyen_tac)}</p></div>
      <div class="as-sec"><b>Công thức</b><p class="as-formula">${esc(doc.cong_thuc)}</p></div>
      ${doc.vi_du ? `<div class="as-sec"><b>Trên lá số này</b><p>${esc(doc.vi_du)}</p></div>` : ""}
      <div class="as-sec"><b>Vị trí đang an</b><p class="as-pos">${esc(doc.vi_tri_text || "—")}</p></div>
    </div>`;
}

export function renderSao(result, query) {
  const q = (query || "").trim().toLowerCase();
  const list = result.sao.filter((s) => !q || s.ten.toLowerCase().includes(q));
  if (!list.length) return `<div class="card empty">Không có sao khớp “${esc(query)}”.</div>`;
  return list.map((s) => `
    <div class="star-row" data-star="${esc(s.ten)}">
      <div class="top"><b data-an-sao="${esc(s.ten)}" title="Xem cách an sao ${esc(s.ten)}">${esc(s.ten)}</b><span class="small muted">${esc(s.nhom)} · ${esc(s.ngu_hanh)} · ${s.cung.length} cung</span></div>
      <div class="small"><button type="button" class="link-btn" data-an-sao="${esc(s.ten)}">Cách an sao ›</button> · <button type="button" class="link-btn" data-sao-luan="${esc(s.ten)}" aria-expanded="false">Đọc sao tại cung ›</button></div>
      <div class="star-source-slot"></div>
      <div class="cungs">${s.cung.map((c) => `${esc(c.cung)} (${esc(c.dia_chi)})${c.dac_tinh ? ` · ${esc(c.dac_tinh)}` : ""}`).join("<br>")}
        ${s.phuong_vi ? `<br><span class="muted">Phương vị: ${esc(s.phuong_vi)}</span>` : ""}</div>
    </div>`).join("");
}

export function renderProfiles(profiles) {
  if (!profiles.length) return `<div class="card empty">Chưa có hồ sơ nào. Lập lá số rồi bấm <b>Lưu hồ sơ</b>.</div>`;
  return profiles.map((p, i) => `
    <div class="card profile">
      <div><b>${esc(p.label)}</b><div class="meta">${esc(p.summary)}</div></div>
      <div class="actions">
        <button class="btn small-btn" data-open="${i}">Mở</button>
        <button class="btn small-btn danger" data-del="${i}">Xóa</button>
      </div>
    </div>`).join("");
}

export { isoDate };
