// Điều khiển ứng dụng: form, nút chức năng, lưu hồ sơ, gọi engine Python (Pyodide).
import { createEngine } from "./engine.js";
import {
  CHI, GIO_LABEL, esc, renderBoard, renderCach, renderCachTinh, renderHanCards, renderHanGio,
  renderAnSaoDetail, renderAnSaoIndex, renderBoardLegend, renderHanStrip, renderLichThang, renderLuuBang,
  renderProfiles, renderSao,
  renderVanTable,
} from "./render.js";

const $ = (sel) => document.querySelector(sel);
const KEY_PROFILES = "tuvi.profiles.v1";
const KEY_LAST = "tuvi.last.v1";

const state = {
  engine: null,
  birth: null,   // thông tin sinh
  view: null,    // ngày/giờ xem
  result: null,  // kết quả engine
  selected: null,          // null = hiển thị thông tin lá số; có tên cung = hiển thị thông tin cung đó
  lich: null,              // tháng lịch đang mở ở tab Vận hạn { nam, thang }
  cachFilter: "all",
  anSao: null,             // tên sao đang mở tài liệu an sao
  anSaoFilter: "",
};

// ------------------------------------------------------------ tiện ích

function toast(message, isError = false) {
  const el = $("#toast");
  el.textContent = message;
  el.className = `toast show${isError ? " error" : ""}`;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.className = "toast"; }, 2600);
}

function todayParts() {
  const d = new Date();
  return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
}

const pad = (n) => String(n).padStart(2, "0");
const isoDate = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

function fillGioSelects() {
  const gio = $("#f-gio");
  gio.innerHTML = CHI.map((c, i) => `<option value="${c}">${c} (${GIO_LABEL[i]})</option>`).join("");
  const gioXem = $("#v-gio");
  gioXem.innerHTML = `<option value="">Không xem giờ</option>` +
    CHI.map((c, i) => `<option value="${i + 1}">${c} (${GIO_LABEL[i]})</option>`).join("");
}

function readBirthForm() {
  const num = (id, label) => {
    const v = Number($(id).value);
    if (!Number.isInteger(v)) throw new Error(`${label} phải là số nguyên`);
    return v;
  };
  const tz = Number($("#f-tz").value);
  if (!Number.isFinite(tz)) throw new Error("Múi giờ không hợp lệ");
  return {
    ten: $("#f-ten").value.trim(),
    ngay: num("#f-ngay", "Ngày"),
    thang: num("#f-thang", "Tháng"),
    nam: num("#f-nam", "Năm"),
    gio_sinh: $("#f-gio").value,
    gioi_tinh: $("#f-gioi").value,
    duong_lich: $("#f-lich").value === "duong",
    thang_nhuan: $("#f-lich").value === "am" && $("#f-nhuan").value === "1",
    time_zone: tz,
  };
}

function fillBirthForm(b) {
  $("#f-ten").value = b.ten || "";
  $("#f-ngay").value = b.ngay;
  $("#f-thang").value = b.thang;
  $("#f-nam").value = b.nam;
  $("#f-gio").value = b.gio_sinh;
  $("#f-gioi").value = b.gioi_tinh;
  $("#f-lich").value = b.duong_lich ? "duong" : "am";
  $("#f-nhuan").value = b.thang_nhuan ? "1" : "0";
  updateLunarField();
  $("#f-tz").value = b.time_zone;
}

function updateLunarField() {
  $("#f-nhuan-label").classList.toggle("hidden", $("#f-lich").value !== "am");
}

/** Đưa các ô nhập về giá trị trống để lập lá số mới. */
function blankBirthForm() {
  $("#f-ten").value = "";
  const t = todayParts();
  $("#f-ngay").value = 1;
  $("#f-thang").value = 1;
  $("#f-nam").value = t.y - 30;
  $("#f-gio").value = "Tý";
  $("#f-gioi").value = "Nam";
  $("#f-lich").value = "duong";
  $("#f-nhuan").value = "0";
  updateLunarField();
  $("#f-tz").value = 7;
}

// ------------------------------------------------------------ điều hướng view

const VIEWS = ["la-so", "van", "cach", "an-sao", "sao", "ho-so"];

/** Chuyển tab. Nhận cả "van" và "view-van" (data-view trong menu có tiền tố view-). */
function navigate(name) {
  let view = String(name || "").replace(/^view-/, "");
  if (view === "new") {
    showForm(true);
    view = "la-so";
  }
  if (!VIEWS.includes(view)) view = "la-so";
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${view}`));
  document.querySelectorAll(".fn").forEach((b) => {
    b.classList.toggle("active", String(b.dataset.view || "").replace(/^view-/, "") === view);
  });
  try { window.scrollTo({ top: 0 }); } catch { /* jsdom/không hỗ trợ */ }
  if (view === "ho-so") renderProfilesView();
}

// ------------------------------------------------------------ tính toán

function compute(birth, view) {
  if (!state.engine) throw new Error("Engine chưa sẵn sàng, vui lòng đợi vài giây rồi thử lại.");
  const lich = state.lich || { nam: view.nam_xem, thang: view.thang_xem };
  const payload = {
    ...birth,
    nam_xem: view.nam_xem,
    thang_xem: view.thang_xem,
    ngay_xem: view.ngay_xem,
    gio_xem: view.gio_xem || null,
    thang_lich: lich,
  };
  const result = state.engine.tinhLaSo(payload);
  state.birth = birth;
  state.view = view;
  state.result = result;
  localStorage.setItem(KEY_LAST, JSON.stringify({ birth, view: { ...view, gio_xem: view.gio_xem || null } }));

  // Engine được nạp lại mỗi lần mở app, còn dữ liệu tra cứu (tài liệu an sao, lịch) lấy từ engine
  // hiện hành nên chỉ cần giữ lá số gần nhất; xem thêm "npm run dev" để preview tự cập nhật.
  renderAll();
}

/** Đổi ngày/giờ xem nhưng giữ nguyên hồ sơ sinh. */
function changeView(partial) {
  if (!state.birth) return;
  const next = { ...state.view, ...partial };
  try {
    compute(state.birth, next);
    return true;
  } catch (err) {
    // Không để ngày/giờ trên form lệch với kết quả đang hiển thị.
    $("#v-date").value = isoDate(state.view.nam_xem, state.view.thang_xem, state.view.ngay_xem);
    $("#v-gio").value = state.view.gio_xem != null ? String(state.view.gio_xem) : "";
    const quick = $("#quick-gio");
    if (quick) quick.value = state.view.gio_xem != null ? String(state.view.gio_xem) : "";
    toast(err.message, true);
    return false;
  }
}

function renderAll() {
  const r = state.result;
  $("#la-so-empty").classList.toggle("hidden", !!r);
  $("#la-so-result").classList.toggle("hidden", !r);
  $("#van-empty").classList.toggle("hidden", !!r);
  $("#van-result").classList.toggle("hidden", !r);
  $("#cach-empty").classList.toggle("hidden", !!r);
  $("#sao-empty").classList.toggle("hidden", !!r);
  $("#sao-result").classList.toggle("hidden", !r);
  $("#btn-save-bar").disabled = !r;
  $("#cach-result").innerHTML = r ? renderCach(r, state.cachFilter) : "";
  if (!r) {
    $("#birth-bar").classList.add("hidden");
    showForm(true);
    return;
  }

  $("#birth-text").textContent = `${state.birth.ten || "Không tên"} · ${pad(state.birth.ngay)}/${pad(state.birth.thang)}/${state.birth.nam}`
    + `${state.birth.duong_lich ? " DL" : " AL"} · ${state.birth.gioi_tinh} · giờ ${state.birth.gio_sinh}`
    + (r.birth?.am_lich_text ? ` · âm ${r.birth.am_lich_text}` : "");
  $("#birth-bar").classList.remove("hidden");
  showForm(false);
  $("#board").innerHTML = renderBoard(r, state.selected);
  drawRelations(state.selected);
  $("#board-legend").innerHTML = renderBoardLegend();
  $("#han-strip-slot").innerHTML = renderHanStrip(r);

  $("#v-date").value = isoDate(state.view.nam_xem, state.view.thang_xem, state.view.ngay_xem);
  $("#v-gio").value = state.view.gio_xem != null ? String(state.view.gio_xem) : "";
  $("#lich-thang").innerHTML = renderLichThang(r);
  $("#han-cards").innerHTML = renderHanCards(r);
  $("#han-gio").innerHTML = renderHanGio(r);
  $("#cach-tinh").innerHTML = renderCachTinh(r);
  $("#van-table").innerHTML = renderVanTable(r);
  $("#luu-bang").innerHTML = renderLuuBang(r);
  $("#an-sao-empty").classList.toggle("hidden", !!r);
  $("#an-sao-result").classList.toggle("hidden", !r);
  if (r) {
    $("#an-sao-panel").innerHTML = renderAnSaoIndex(r, state.anSaoFilter);
    renderAnSaoPanel();
  }
  $("#sao-list").innerHTML = renderSao(r, $("#sao-search").value);
}

/** Hiện/ẩn khung tài liệu an sao của một sao. */
function renderAnSaoPanel(scroll = false) {
  const slot = $("#an-sao-panel");
  if (!slot) return;
  const detail = state.anSao && state.result ? renderAnSaoDetail(state.result, state.anSao) : "";
  slot.querySelectorAll("#an-sao-detail").forEach((el) => el.remove());
  slot.querySelectorAll(".as-chip").forEach((chip) => {
    chip.classList.toggle("active", chip.dataset.anSao === state.anSao);
  });
  if (detail) {
    slot.insertAdjacentHTML("beforeend", detail);
    if (scroll) slot.querySelector("#an-sao-detail").scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

function openAnSao(ten, scroll = true) {
  if (!state.result) {
    toast("Hãy lập lá số trước để xem tài liệu an sao.", true);
    return;
  }
  navigate("an-sao");
  state.anSao = ten;
  renderAnSaoPanel(scroll);
  document.querySelectorAll("#an-sao-panel .as-chip").forEach((chip) => {
    chip.classList.toggle("active", chip.dataset.anSao === ten);
  });
}

function showForm(open) {
  $("#form-birth").classList.toggle("hidden", !open);
  $("#btn-form-close").classList.toggle("hidden", !state.result);
  if (open) {
    $("#birth-bar").classList.add("hidden");
    document.querySelector("#form-birth h2").textContent = state.result ? "Sửa thông tin sinh" : "Lập lá số mới";
  } else if (state.result) {
    $("#birth-bar").classList.remove("hidden");
  }
}

function selectPalace(name) {
  state.selected = state.selected === name ? null : name;   // chạm lại cùng cung để đóng
  $("#board").innerHTML = renderBoard(state.result, state.selected);
  drawRelations(state.selected);
}

/** Vẽ đường tam hợp (xanh, liền) và xung chiếu (đỏ, đứt) từ cung đang chọn. */
function drawRelations(name) {
  const svg = $("#board-lines");
  const wrap = $("#board-wrap");
  const W = wrap.clientWidth, H = wrap.clientHeight;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.setAttribute("width", W);
  svg.setAttribute("height", H);
  svg.innerHTML = "";
  if (!name || !state.result) return;
  const rel = state.result.relations[name] || {};
  const wb = wrap.getBoundingClientRect();
  const point = (n) => {
    const el = document.querySelector(`#board .cell[data-cung="${CSS.escape(n)}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left - wb.left + r.width / 2, y: r.top - wb.top + r.height / 2 };
  };
  const from = point(name);
  if (!from) return;
  const seg = (a, b, cls) => `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="${cls}"/>`;
  let out = "";
  const th = (rel.tam_hop || []).map((x) => point(x.cung)).filter(Boolean);
  th.forEach((t) => { out += seg(from, t, "ln-tamhop"); });
  if (th.length === 2) out += seg(th[0], th[1], "ln-tamhop");
  (rel.xung_chieu || []).map((x) => point(x.cung)).filter(Boolean).forEach((t) => { out += seg(from, t, "ln-xung"); });
  svg.innerHTML = out;
}

// ------------------------------------------------------------ hồ sơ

function loadProfiles() {
  try { return JSON.parse(localStorage.getItem(KEY_PROFILES) || "[]"); } catch { return []; }
}
function saveProfiles(list) { localStorage.setItem(KEY_PROFILES, JSON.stringify(list)); }

function profileLabel(b) {
  return `${b.ten || "Không tên"} · ${pad(b.ngay)}/${pad(b.thang)}/${b.nam} · ${b.duong_lich ? "DL" : `AL${b.thang_nhuan ? " nhuận" : ""}`}`;
}

function renderProfilesView() {
  const list = loadProfiles();
  $("#ho-so-list").innerHTML = renderProfiles(list.map((p) => ({
    label: p.label,
    summary: `${p.birth.gioi_tinh} · giờ ${p.birth.gio_sinh} · lưu ${new Date(p.savedAt).toLocaleDateString("vi-VN")}`,
  })));
}

// ------------------------------------------------------------ sự kiện

function bindEvents() {
  const setMenu = (open) => {
    $("#menu").classList.toggle("hidden", !open);
    $("#btn-menu").setAttribute("aria-expanded", String(open));
  };
  $("#btn-menu").addEventListener("click", () => setMenu($("#menu").classList.contains("hidden")));
  $("#btn-menu-close").addEventListener("click", () => setMenu(false));
  $("#menu").addEventListener("click", (ev) => { if (ev.target.id === "menu") setMenu(false); });
  document.querySelectorAll(".fn").forEach((btn) => btn.addEventListener("click", () => {
    setMenu(false);
    if (btn.dataset.view === "new") newChart();
    else navigate(btn.dataset.view);
  }));

  // Nút chức năng "Lá số mới" (thanh trên và thanh tóm tắt): xóa form và mở form trống.
  const newChart = () => {
    state.selected = null;
    state.anSao = null;
    blankBirthForm();
    navigate("la-so");
    showForm(true);
    $("#f-ten").focus();
  };
  $("#btn-new").addEventListener("click", newChart);
  $("#btn-new-bar").addEventListener("click", newChart);

  $("#f-lich").addEventListener("change", updateLunarField);
  $("#btn-edit").addEventListener("click", () => showForm(true));
  $("#btn-form-close").addEventListener("click", () => showForm(false));

  $("#form-birth").addEventListener("submit", (ev) => {
    ev.preventDefault();
    try {
      if (!state.engine) throw new Error("Engine đang nạp, vui lòng đợi vài giây rồi bấm Lập lá số lại.");
      const birth = readBirthForm();
      const t = todayParts();
      state.selected = null;
      state.lich = { nam: t.y, thang: t.m };
      compute(birth, { nam_xem: t.y, thang_xem: t.m, ngay_xem: t.d, gio_xem: state.view?.gio_xem || null });
      toast("Đã lập lá số");
      navigate("la-so");
    } catch (err) {
      toast(err.message, true);
    }
  });

  $("#btn-save-bar").addEventListener("click", () => {
    if (!state.birth) return;
    try {
      const list = loadProfiles();
      const key = JSON.stringify(state.birth);
      const next = list.filter((p) => JSON.stringify(p.birth) !== key);
      next.unshift({ label: profileLabel(state.birth), birth: state.birth, savedAt: Date.now() });
      saveProfiles(next);
      toast("Đã lưu hồ sơ");
    } catch (err) {
      toast("Không lưu được hồ sơ. Bộ nhớ thiết bị có thể đã đầy hoặc không khả dụng.", true);
    }
  });

  $("#form-view").addEventListener("submit", (ev) => {
    ev.preventDefault();
    try {
      const [y, m, d] = $("#v-date").value.split("-").map(Number);
      if (!y || !m || !d) throw new Error("Ngày xem không hợp lệ");
      const gio = $("#v-gio").value ? Number($("#v-gio").value) : null;
      const previousCalendar = state.lich;
      state.lich = { nam: y, thang: m };
      if (changeView({ nam_xem: y, thang_xem: m, ngay_xem: d, gio_xem: gio })) {
        toast("Đã tính hạn theo ngày xem");
      } else {
        state.lich = previousCalendar;
      }
    } catch (err) {
      toast(err.message, true);
    }
  });

  $("#btn-today").addEventListener("click", () => {
    if (!state.birth || !state.engine) return;
    const t = todayParts();
    state.lich = { nam: t.y, thang: t.m };
    changeView({ nam_xem: t.y, thang_xem: t.m, ngay_xem: t.d });
  });

  // ----- tab Vận hạn: lịch tháng, ngày hạn, hạn giờ
  $("#lich-thang").addEventListener("click", (ev) => {
    if (!state.birth || !state.result || !state.engine) return;
    const step = ev.target.closest("[data-thang]");
    if (step) {
      const cur = state.lich || { nam: state.view.nam_xem, thang: state.view.thang_xem };
      const delta = Number(step.dataset.thang);
      let m = cur.thang + delta, y = cur.nam;
      if (m < 1) { m = 12; y -= 1; }
      if (m > 12) { m = 1; y += 1; }
      state.lich = { nam: y, thang: m };
      compute(state.birth, state.view);
      return;
    }
    if (ev.target.closest("#btn-cal-today")) {
      const t = todayParts();
      state.lich = { nam: t.y, thang: t.m };
      changeView({ nam_xem: t.y, thang_xem: t.m, ngay_xem: t.d });
      return;
    }
    const day = ev.target.closest("[data-ngay]");
    if (day && state.birth) {
      const [y, m, d] = day.dataset.ngay.split("-").map(Number);
      const previousCalendar = state.lich;
      state.lich = { nam: y, thang: m };
      if (!changeView({ nam_xem: y, thang_xem: m, ngay_xem: d })) state.lich = previousCalendar;
    }
  });

  $("#han-gio").addEventListener("change", (ev) => {
    if (ev.target.id !== "quick-gio" || !state.birth || !state.engine) return;
    const value = ev.target.value ? Number(ev.target.value) : null;
    if (changeView({ gio_xem: value }) && value) toast(`Xem hạn giờ ${CHI[value - 1]}`);
  });

  $("#han-gio").addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-gio]");
    if (!btn || !state.birth || !state.engine) return;
    if (changeView({ gio_xem: Number(btn.dataset.gio) })) toast(`Xem hạn giờ ${CHI[Number(btn.dataset.gio) - 1]}`);
  });

  // ----- Cách cục: lọc theo nhóm
  $("#cach-result").addEventListener("click", (ev) => {
    const chip = ev.target.closest("[data-cach-filter]");
    if (!chip) return;
    state.cachFilter = chip.dataset.cachFilter;
    $("#cach-result").innerHTML = renderCach(state.result, state.cachFilter);
  });

  // ----- Tài liệu an sao: chạm tên sao ở bàn số / bảng cung / mục lục
  $("#board").addEventListener("click", (ev) => {
    const star = ev.target.closest("[data-star]");
    if (star) { ev.stopPropagation(); openAnSao(star.dataset.star, false); }
  });
  $("#board").addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    const star = ev.target.closest("[data-star]");
    if (star) { ev.preventDefault(); ev.stopPropagation(); openAnSao(star.dataset.star); }
  });
  $("#an-sao-panel").addEventListener("click", (ev) => {
    const chip = ev.target.closest("[data-an-sao]");
    if (chip) {
      state.anSao = chip.dataset.anSao;
      renderAnSaoPanel();
      document.querySelectorAll("#an-sao-panel .as-chip").forEach((c) => {
        c.classList.toggle("active", c.dataset.anSao === state.anSao);
      });
      return;
    }
    if (ev.target.closest("[data-close-an-sao]")) {
      state.anSao = null;
      renderAnSaoPanel();
      document.querySelectorAll("#an-sao-panel .as-chip.active").forEach((c) => c.classList.remove("active"));
    }
  });
  $("#an-sao-panel").addEventListener("input", (ev) => {
    if (ev.target.id !== "an-sao-search") return;
    const box = ev.target.closest(".an-sao-index");
    const value = ev.target.value;
    state.anSaoFilter = value;
    // chỉ vẽ lại phần mục lục, giữ nguyên ô tìm kiếm đang gõ
    const html = renderAnSaoIndex(state.result, value);
    const tmp = document.createElement("div");
    tmp.innerHTML = html;
    const fresh = tmp.querySelector(".an-sao-index");
    if (fresh) {
      box.replaceWith(fresh);
      const input = fresh.querySelector("#an-sao-search");
      input.focus();
      input.setSelectionRange(value.length, value.length);
    }
    renderAnSaoPanel();
  });

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && state.anSao) {
      state.anSao = null;
      renderAnSaoPanel();
      document.querySelectorAll("#an-sao-panel .as-chip.active").forEach((c) => c.classList.remove("active"));
    }
  });

  window.addEventListener("resize", () => drawRelations(state.selected));
  $("#board").addEventListener("click", (ev) => {
    if (ev.target.closest("[data-close]")) { selectPalace(state.selected); return; }
    const cell = ev.target.closest(".cell");
    if (cell) selectPalace(cell.dataset.cung);
  });
  $("#board").addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    const cell = ev.target.closest(".cell");
    if (cell) { ev.preventDefault(); selectPalace(cell.dataset.cung); }
  });

  $("#sao-search").addEventListener("input", () => {
    if (state.result) $("#sao-list").innerHTML = renderSao(state.result, $("#sao-search").value);
  });
  $("#sao-list").addEventListener("click", (ev) => {
    const doc = ev.target.closest("[data-an-sao]");
    if (doc) { ev.stopPropagation(); openAnSao(doc.dataset.anSao, false); return; }
    const row = ev.target.closest(".star-row");
    if (row) row.classList.toggle("open");
  });

  $("#ho-so-list").addEventListener("click", (ev) => {
    const list = loadProfiles();
    const openBtn = ev.target.closest("[data-open]");
    const delBtn = ev.target.closest("[data-del]");
    if (openBtn) {
      const p = list[Number(openBtn.dataset.open)];
      if (!state.engine) { toast("Engine đang nạp, vui lòng đợi…", true); return; }
      fillBirthForm(p.birth);
      const t = todayParts();
      state.selected = null;
      state.lich = { nam: t.y, thang: t.m };
      try {
        compute(p.birth, { nam_xem: t.y, thang_xem: t.m, ngay_xem: t.d, gio_xem: null });
        navigate("la-so");
      } catch (err) { toast(err.message, true); }
    }
    if (delBtn) {
      list.splice(Number(delBtn.dataset.del), 1);
      saveProfiles(list);
      renderProfilesView();
      toast("Đã xóa hồ sơ");
    }
  });
}

// ------------------------------------------------------------ khởi động

async function boot() {
  fillGioSelects();
  bindEvents();
  const t = todayParts();
  blankBirthForm();

  try {
    const last = JSON.parse(localStorage.getItem(KEY_LAST) || "null");
    if (last?.birth) fillBirthForm(last.birth);
  } catch { /* bỏ qua */ }

  const status = (text) => { $("#engine-status").textContent = text; $("#engine-status").className = "status"; };
  try {
    const [loadPyodide, bundle] = await Promise.all([
      waitForPyodide(),
      fetch("py/bundle.json").then((r) => { if (!r.ok) throw new Error("Không đọc được engine"); return r.json(); }),
    ]);
    state.engine = await createEngine({ loadPyodide, indexURL: "pyodide/", bundle, onStatus: status });
    status("Sẵn sàng · engine an sao offline");
    try {
      const last = JSON.parse(localStorage.getItem(KEY_LAST) || "null");
      if (last?.birth) {
        fillBirthForm(last.birth);
        state.lich = { nam: last.view?.nam_xem || t.y, thang: last.view?.thang_xem || t.m };
        compute(last.birth, { ...last.view, gio_xem: last.view?.gio_xem || null });
        toast("Đã mở lá số gần nhất");
      }
    } catch (err) {
      toast(`Không mở được lá số đã lưu: ${err.message}`, true);
    }
  } catch (err) {
    console.error(err);
    status("Lỗi nạp engine");
    $("#engine-status").classList.add("error");
    toast(`Không khởi động được engine: ${err.message}`, true);
  }
  if (!state.result) $("#v-date").value = isoDate(t.y, t.m, t.d);
}

function waitForPyodide() {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const tick = () => {
      if (typeof window.loadPyodide === "function") return resolve(window.loadPyodide);
      if (Date.now() - started > 15000) return reject(new Error("pyodide.js chưa tải xong"));
      setTimeout(tick, 50);
    };
    tick();
  });
}

boot();
