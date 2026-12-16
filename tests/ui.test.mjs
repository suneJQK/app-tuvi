// Kiểm thử giao diện thật trên DOM (jsdom) + engine Python thật (Pyodide):
// chuyển tab, chọn giờ xem (Lưu thời), lịch tháng, lưu/mở hồ sơ, tài liệu an sao.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { loadPyodide } from "pyodide";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const engineDir = join(root, "engine");
const indexHTML = readFileSync(join(root, "web", "index.html"), "utf8");

function readBundle() {
  const bundle = {};
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) { if (name !== "__pycache__") walk(full); }
      else if (/\.(py|json)$/.test(name)) bundle[relative(engineDir, full).split("\\").join("/")] = readFileSync(full, "utf8");
    }
  };
  walk(engineDir);
  return bundle;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let win;
const $ = (sel) => win.document.querySelector(sel);
const $$ = (sel) => [...win.document.querySelectorAll(sel)];
const click = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true }));
const submit = (el) => el.dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
const waitFor = async (fn, timeout = 20000) => {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (fn()) return true;
    await wait(100);
  }
  throw new Error("hết thời gian chờ điều kiện");
};

before(async () => {
  const bundle = readBundle();
  const html = indexHTML.replace(/<script[\s\S]*?<\/script>/g, "");
  const dom = new JSDOM(html, { url: "http://localhost/", pretendToBeVisual: true, runScripts: "outside-only" });
  win?.close();
  win = dom.window;
  globalThis.window = win;
  globalThis.document = win.document;
  Object.defineProperty(globalThis, "localStorage", { value: win.localStorage, configurable: true });
  globalThis.CSS = { escape: (s) => s };
  globalThis.HTMLElement = win.HTMLElement;
  win.scrollTo = () => {};
  win.loadPyodide = () => loadPyodide({ indexURL: join(root, "node_modules", "pyodide") + "/" });
  const fetchStub = async () => ({ ok: true, json: async () => bundle });
  win.fetch = fetchStub;
  globalThis.fetch = fetchStub;
  win.localStorage.clear();
  await import(join(root, "web", "js", "app.js") + "?t=" + Date.now());
  await waitFor(() => win.document.querySelector("#engine-status").textContent.includes("Sẵn sàng"));
});

after(() => { win?.close(); });

test("mở app: engine sẵn sàng và mọi mục trong menu chuyển đúng tab", async () => {
  assert.match($("#engine-status").textContent, /Sẵn sàng/);
  const views = [["view-la-so", "view-la-so"], ["view-van", "view-van"], ["view-cach", "view-cach"],
    ["view-an-sao", "view-an-sao"], ["view-sao", "view-sao"], ["view-ho-so", "view-ho-so"]];
  for (const [dataView, viewId] of views) {
    click($(`.fn[data-view="${dataView}"]`));
    await wait(50);
    assert.equal($(".view.active")?.id, viewId, `menu ${dataView} phải mở ${viewId}`);
  }
});

test("lập lá số: bàn số 12 cung + dải hạn + chú giải chỉ trong tab Lá số", async () => {
  click($('.fn[data-view="view-la-so"]'));
  $("#f-ten").value = "Nguyễn Văn A";
  $("#f-ngay").value = 15; $("#f-thang").value = 8; $("#f-nam").value = 1990;
  $("#f-gio").value = "Ngọ"; $("#f-gioi").value = "Nam"; $("#f-lich").value = "duong";
  submit($("#form-birth"));
  await waitFor(() => $$("#board .cell").length === 12);
  assert.equal($$("#board .cell").length, 12);
  const labels = $$("#board .cell .luu-thoi").map((el) => el.textContent.trim());
  assert.equal(labels.length, 12);
  assert.equal(new Set(labels).size, 12);
  assert.ok(labels.includes("G TÝ") && labels.includes("G HỢI"));
  assert.ok($("#han-strip-slot").innerHTML.includes("ĐV"));
  assert.ok($("#la-so-result").innerHTML.includes("board-legend"));
  assert.match($("#board .center-info").textContent, /Cân lượng/);
  assert.match($("#board .center-info").textContent, /Lai nhân cung/);
  assert.equal($$("#board .c-name small").length, 1);
  assert.match($("#birth-calculation details").textContent, /Cân lượng.*năm.*tháng.*ngày.*giờ/s);
  assert.match($("#birth-calculation details").textContent, /Tháng nhuận/);
  assert.equal($("#birth-calculation a").href, "https://tracuutuvi.com/cach-tinh-can-luong-chi.html");
  assert.ok(!$("#la-so-result").innerHTML.includes("an-sao-index"), "tab Lá số không chứa tài liệu an sao");
});

// Kiểm tra việc chuyển tab và yêu cầu mở sách. PDF.js và canvas được kiểm thử trong document-reader.
function followNamPhaiLink(button, page) {
  assert.equal(button.dataset.docBook, 'nam-phai');
  click(button);
  assert.equal($('.view.active').id, 'view-tai-lieu');
  assert.match($('#doc-title').textContent, /Tử Vi Nam Phái/);
  assert.equal($('#doc-page').value, String(page));
}

test("Cách cục: chọn câu phú khớp hoặc bộ cũ, không lẫn nguồn", () => {
  click($('.fn[data-view="view-cach"]'));
  assert.match($("#cach-result").textContent, /Mệnh Lý Thiên Cơ/);
  click($('[data-cach-filter="phu"]'));
  assert.ok($('[data-cach-filter="phu"]').classList.contains("active"));
  assert.match($("#cach-result").textContent, /Tử Vi Phá Quân tọa mệnh/);
  assert.match($("#cach-result").textContent, /PDF 113/);
  followNamPhaiLink($('#cach-result .prose [data-doc-page="113"]'), 113);
  click($('.fn[data-view="view-cach"]'));
  click($('[data-cach-filter="cu"]'));
  assert.match($("#cach-result").textContent, /chưa đối chiếu/);
  click($('[data-cach-filter="all"]'));
  assert.ok($('[data-cach-filter="all"]').classList.contains("active"));
});

test("tra cứu nguyên văn sách và đoạn sao tại cung của lá số", async () => {
  click($('.fn[data-view="view-cach"]'));
  $("#book-search-query").value = "Thiên Cơ Thiên Lương đồng Thìn Tuất";
  submit($("#book-search-form"));
  await waitFor(() => $("#book-search-results").textContent.includes("trang chứa từ khóa"));
  assert.match($("#book-search-results").textContent, /PDF 155/);
  assert.match($("#book-search-results").textContent, /không phải/);
  $('#book-search-results .source-page').open = true;
  followNamPhaiLink($('#book-search-results [data-doc-page="155"]'), 155);
  click($('.fn[data-view="view-sao"]'));
  const button = $('[data-sao-luan="Tử vi"]');
  assert.ok(button);
  click(button);
  await waitFor(() => button.closest('.star-row').querySelector('.star-source .source-page'));
  assert.match(button.closest('.star-row').querySelector('.star-source').textContent, /không phải tất cả điều kiện/);
  const excerpt = button.closest('.star-row').querySelector('.source-page');
  excerpt.open = true;
  followNamPhaiLink(excerpt.querySelector('[data-doc-page]'), excerpt.querySelector('summary').textContent.match(/PDF (\d+)/)[1]);
  click($('.fn[data-view="view-sao"]'));
  assert.equal(button.getAttribute('aria-expanded'),'true');
  click(button);
  assert.equal(button.getAttribute('aria-expanded'),'false');
});

test("Lưu thời tự hiện trên lá số, cập nhật khi sang canh và cho phép chọn thủ công", () => {
  const RealDate = globalThis.Date;
  const base = new RealDate(); base.setHours(0, 59, 0, 0);
  let now = base.getTime();
  globalThis.Date = class extends RealDate {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  };
  try {
    click($("#btn-new"));
    $("#f-ten").value = "Nguyễn Văn A";
    $("#f-ngay").value = 15; $("#f-thang").value = 8; $("#f-nam").value = 1990;
    submit($("#form-birth"));
    assert.equal(JSON.parse(win.localStorage.getItem("tuvi.last.v1")).view.gio_xem, 1);
    assert.match($("#board .center-info .ci-han").textContent, /Tý · tự động/);
    assert.match($("#han-strip-slot").textContent, /L\.giờ.*giờ Tý · tự động/s);
    assert.ok($("#board .luu-line b.cur"));
    now += 60_000; // 01:00, sang giờ Sửu
    win.dispatchEvent(new win.Event("focus"));
    assert.equal(JSON.parse(win.localStorage.getItem("tuvi.last.v1")).view.gio_xem, 2);
    assert.match($("#board .center-info .ci-han").textContent, /Sửu · tự động/);
    click($('.fn[data-view="view-van"]'));
    const quick = $("#quick-gio"); quick.value = "5";
    quick.dispatchEvent(new win.Event("change", { bubbles: true }));
    now += 2 * 60 * 60 * 1000;
    win.dispatchEvent(new win.Event("focus"));
    assert.equal($("#quick-gio").value, "5", "giờ thủ công không tự đổi");
    assert.equal(JSON.parse(win.localStorage.getItem("tuvi.last.v1")).view.gio_tu_dong, false);
    click($("[data-gio-auto]"));
    assert.equal($("#quick-gio").value, "3");
    assert.equal(JSON.parse(win.localStorage.getItem("tuvi.last.v1")).view.gio_tu_dong, true);
    $("#v-date").value = "2020-05-20";
    submit($("#form-view"));
    now += 2 * 60 * 60 * 1000;
    win.dispatchEvent(new win.Event("focus"));
    assert.equal($("#v-date").value, "2020-05-20", "không tự đổi ngày người dùng chọn");
    assert.equal($("#quick-gio").value, "4");
  } finally {
    globalThis.Date = RealDate;
    win.dispatchEvent(new win.Event("focus"));
  }
});

test("Lưu thời: chọn giờ xem bằng ô chọn nhanh và bằng ô giờ của form Vận hạn", async () => {
  click($('.fn[data-view="view-van"]'));
  await wait(50);
  const luuThoi = () => $$("#han-cards .han-item").map((x) => x.textContent).find((t) => t.includes("Lưu thời"));

  const quick = $("#quick-gio");
  assert.ok(quick, "phải có ô chọn giờ xem nhanh");
  quick.value = "5";
  quick.dispatchEvent(new win.Event("change", { bubbles: true }));
  await waitFor(() => $(".gio-chip.cur"));
  // Can giờ phụ thuộc Can ngày xem nên chỉ kiểm tra tên giờ + đồng bộ
  assert.match($(".gio-chip.cur b").textContent, /Thìn$/);
  assert.match(luuThoi(), /Giờ \S+ Thìn/);
  assert.equal($("#v-gio").value, "5", "ô giờ của form phải đồng bộ");

  $("#v-gio").value = "2";
  submit($("#form-view"));
  await waitFor(() => $('[data-gio="2"]').classList.contains("cur"));
  assert.match(luuThoi(), /Giờ \S+ Sửu/);
  assert.equal($("#quick-gio").value, "2", "ô chọn nhanh phải đồng bộ");
});

test("Lưu thời giữ nguyên khi đổi ngày/tháng và được lưu lại cho lần mở sau", async () => {
  const day = $("[data-ngay]");
  const iso = day.dataset.ngay;
  click(day);
  await waitFor(() => $("#v-date").value === iso);
  assert.equal($("#v-gio").value, "2", "đổi ngày không được mất giờ đã chọn");
  assert.equal($("#quick-gio").value, "2", "ô chọn nhanh giữ nguyên giờ");
  assert.ok($('[data-gio="2"]').classList.contains("cur"));

  const saved = JSON.parse(win.localStorage.getItem("tuvi.last.v1"));
  assert.equal(saved.view.gio_xem, 2, "giờ xem phải được lưu lại");
});

test("lịch tháng chọn ngày hạn hoạt động", async () => {
  const before = $(".cal-nav b").textContent;
  click($('[data-thang="1"]'));
  await waitFor(() => $(".cal-nav b").textContent !== before);
  assert.notEqual($(".cal-nav b").textContent, before);
  const cell = $("[data-ngay]");
  const iso = cell.dataset.ngay;
  click(cell);
  await waitFor(() => $("#v-date").value === iso);
  assert.equal($("#v-date").value, iso);
});

test("hạn giờ: đủ 12 canh giờ, có Can Chi giờ và cách tính", async () => {
  assert.equal($$("[data-gio]").length, 12);
  assert.ok($("#cach-tinh").innerHTML.includes("Lưu thời"));
  assert.ok($("#cach-tinh").innerHTML.includes("Ngũ Thử Độn"));
});

test("lưu hồ sơ và mở lại hồ sơ", async () => {
  click($("#btn-save-bar"));
  await wait(100);
  click($('.fn[data-view="view-ho-so"]'));
  await wait(100);
  assert.equal($$(".profile").length, 1);
  click($("[data-open]"));
  await waitFor(() => $(".view.active")?.id === "view-la-so");
  assert.equal($("#f-ten").value, "Nguyễn Văn A");
});

test("lưu hồ sơ không tự xóa khi đã có 50 hồ sơ và báo lỗi nếu bộ nhớ đầy", () => {
  const key = "tuvi.profiles.v1";
  const original = win.localStorage.getItem(key);
  const current = JSON.parse(win.localStorage.getItem("tuvi.last.v1")).birth;
  const profiles = Array.from({ length: 50 }, (_, i) => ({
    label: `Hồ sơ ${i}`, birth: { ...current, ten: `Hồ sơ ${i}` }, savedAt: i,
  }));
  win.localStorage.setItem(key, JSON.stringify(profiles));
  click($("#btn-save-bar"));
  let saved = JSON.parse(win.localStorage.getItem(key));
  assert.equal(saved.length, 51);
  assert.ok(saved.some((p) => p.label === "Hồ sơ 49"));

  const storageProto = Object.getPrototypeOf(win.localStorage);
  const setItem = storageProto.setItem;
  storageProto.setItem = () => { throw new win.DOMException("full", "QuotaExceededError"); };
  try {
    click($("#btn-save-bar"));
    assert.ok($("#toast").classList.contains("error"));
    assert.match($("#toast").textContent, /Không lưu được hồ sơ/);
    assert.equal(JSON.parse(win.localStorage.getItem(key)).length, 51);
  } finally {
    storageProto.setItem = setItem;
    if (original === null) win.localStorage.removeItem(key);
    else win.localStorage.setItem(key, original);
  }
});

test("cảnh báo khi lập lá số có ngày sinh trong tương lai", () => {
  click($("#btn-new"));
  $("#f-ngay").value = 1; $("#f-thang").value = 1; $("#f-nam").value = 2199;
  submit($("#form-birth"));
  assert.ok($("#toast").classList.contains("error"));
  assert.match($("#toast").textContent, /trước ngày sinh.*tương lai/);
  click($("#btn-form-close"));
});

test("tài liệu an sao là mục riêng, chọn sao hiện cách an", async () => {
  click($('.fn[data-view="view-an-sao"]'));
  await wait(50);
  assert.ok($$(".as-chip").length >= 100);
  click($('.as-chip[data-an-sao="Tử vi"]'));
  await wait(50);
  const detail = $("#an-sao-detail");
  assert.ok(detail && detail.textContent.includes("Cách an sao Tử vi"));
  assert.ok(detail.textContent.includes("Công thức") && detail.textContent.includes("Vị trí đang an"));

  // Chạm sao trên bàn số chỉ chọn cung, không chuyển tới tài liệu an sao.
  click($('.fn[data-view="view-la-so"]'));
  await wait(50);
  const star = $("#board .cell .sc");
  assert.ok(star && !star.hasAttribute("data-star") && !star.hasAttribute("tabindex"));
  click(star);
  assert.equal($(".view.active")?.id, "view-la-so");
  assert.ok($("#board .center-palace"));
  const centerStar = $("#board .center-palace .cp-sec span");
  if (centerStar) click(centerStar);
  assert.equal($(".view.active")?.id, "view-la-so");
  assert.ok(!$("#board [data-star]"));

  // Danh bạ sao vẫn mở được tài liệu như trước.
  click($('.fn[data-view="view-sao"]'));
  const directoryStar = $("#sao-list [data-an-sao]");
  assert.ok(directoryStar);
  const name = directoryStar.dataset.anSao;
  click(directoryStar);
  assert.equal($(".view.active")?.id, "view-an-sao");
  assert.ok($("#an-sao-detail")?.textContent.includes(name));
});

test("nút Lá số mới mở form trống", async () => {
  click($("#btn-new"));
  await wait(50);
  assert.ok(!$("#form-birth").classList.contains("hidden"));
  assert.equal($("#f-ten").value, "");
});

test("menu tạo lá số mới và lựa chọn tháng nhuận", async () => {
  click($('.fn[data-view="new"]'));
  assert.equal($("#f-ten").value, "");
  assert.ok($("#f-nhuan-label").classList.contains("hidden"));
  $("#f-lich").value = "am";
  $("#f-lich").dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.ok(!$("#f-nhuan-label").classList.contains("hidden"));
  $("#f-nhuan").value = "1";
  $("#f-ngay").value = 1; $("#f-thang").value = 2; $("#f-nam").value = 2023;
  submit($("#form-birth"));
  assert.match($("#birth-text").textContent, /nhuận/);
  assert.equal(JSON.parse(win.localStorage.getItem("tuvi.last.v1")).birth.thang_nhuan, true);
});

test("không báo thành công nếu tính hạn thất bại", () => {
  click($('.fn[data-view="view-van"]'));
  const previous = $("#v-date").value;
  $("#v-date").value = "9999-12-31";
  submit($("#form-view"));
  assert.equal($("#v-date").value, previous);
  assert.ok($("#toast").classList.contains("error"));
  assert.doesNotMatch($("#toast").textContent, /Đã tính hạn/);
});

test("mở lại app giữ ngày xem, giờ xem và tháng nhuận đã lưu", async () => {
  const last = JSON.parse(win.localStorage.getItem("tuvi.last.v1"));
  last.view = { nam_xem: 2023, thang_xem: 3, ngay_xem: 22, gio_xem: 5 };
  const html = indexHTML.replace(/<script[\s\S]*?<\/script>/g, "");
  const dom = new JSDOM(html, { url: "http://localhost/", pretendToBeVisual: true, runScripts: "outside-only" });
  win?.close();
  win = dom.window;
  globalThis.window = win;
  globalThis.document = win.document;
  Object.defineProperty(globalThis, "localStorage", { value: win.localStorage, configurable: true });
  globalThis.HTMLElement = win.HTMLElement;
  win.scrollTo = () => {};
  win.localStorage.setItem("tuvi.last.v1", JSON.stringify(last));
  win.loadPyodide = () => loadPyodide({ indexURL: join(root, "node_modules", "pyodide") + "/" });
  const fetchStub = async () => ({ ok: true, json: async () => readBundle() });
  win.fetch = fetchStub;
  globalThis.fetch = fetchStub;
  await import(join(root, "web", "js", "app.js") + "?reload=" + Date.now());
  await waitFor(() => $("#board .cell"));
  assert.equal($("#v-date").value, "2023-03-22");
  assert.equal($("#v-gio").value, "5");
  assert.equal($("#f-nhuan").value, "1");
  assert.match($("#birth-text").textContent, /nhuận/);
});

test("lá số cũ có ngày xem sai không làm báo lỗi nạp engine", async () => {
  const last = JSON.parse(win.localStorage.getItem("tuvi.last.v1"));
  last.view = { nam_xem: 2022, thang_xem: 1, ngay_xem: 1, gio_xem: null };
  const html = indexHTML.replace(/<script[\s\S]*?<\/script>/g, "");
  const dom = new JSDOM(html, { url: "http://localhost/", pretendToBeVisual: true, runScripts: "outside-only" });
  win?.close();
  win = dom.window;
  globalThis.window = win;
  globalThis.document = win.document;
  Object.defineProperty(globalThis, "localStorage", { value: win.localStorage, configurable: true });
  globalThis.HTMLElement = win.HTMLElement;
  win.scrollTo = () => {};
  win.localStorage.setItem("tuvi.last.v1", JSON.stringify(last));
  win.loadPyodide = () => loadPyodide({ indexURL: join(root, "node_modules", "pyodide") + "/" });
  const fetchStub = async () => ({ ok: true, json: async () => readBundle() });
  win.fetch = fetchStub;
  globalThis.fetch = fetchStub;
  await import(join(root, "web", "js", "app.js") + "?invalid=" + Date.now());
  await waitFor(() => $("#toast").textContent.includes("Không mở được lá số"));
  assert.match($("#engine-status").textContent, /Sẵn sàng/);
  assert.match($("#toast").textContent, /trước ngày sinh/);
});

test("bộ nhớ đầy vẫn vẽ lá số mới nhất và cảnh báo không lưu", async () => {
  click($("#btn-new"));
  $("#f-ten").value = "Lá số mới khi đầy";
  $("#f-ngay").value = 10; $("#f-thang").value = 4; $("#f-nam").value = 1992;
  const proto = Object.getPrototypeOf(win.localStorage), original = proto.setItem;
  proto.setItem = () => { throw new win.DOMException("full", "QuotaExceededError"); };
  try {
    submit($("#form-birth"));
    assert.match($("#birth-text").textContent, /Lá số mới khi đầy/);
    assert.match($("#board .center-info").textContent, /Lá số mới khi đầy/);
    assert.match($("#toast").textContent, /không lưu được lá số gần nhất/);
    assert.ok($("#toast").classList.contains("error"));
    click($("#board .cell"));
    assert.ok($("#board .center-palace"));
    assert.match($("#birth-text").textContent, /Lá số mới khi đầy/);
    click($('.fn[data-view="view-van"]'));
    const quick = $("#quick-gio");
    quick.value = "2";
    quick.dispatchEvent(new win.Event("change", { bubbles: true }));
    assert.equal($("#v-gio").value, "2");
    assert.match($("#toast").textContent, /không lưu được lá số gần nhất/);
  } finally { proto.setItem = original; }
});

test("mở lại lá số tự động đồng bộ canh giờ theo đồng hồ mới", async () => {
  const last = JSON.parse(win.localStorage.getItem("tuvi.last.v1"));
  last.view = { nam_xem: 2025, thang_xem: 5, ngay_xem: 20, gio_xem: 1, gio_tu_dong: true };
  const html = indexHTML.replace(/<script[\s\S]*?<\/script>/g, "");
  const dom = new JSDOM(html, { url: "http://localhost/", pretendToBeVisual: true, runScripts: "outside-only" });
  win?.close();
  win = dom.window;
  globalThis.window = win;
  globalThis.document = win.document;
  Object.defineProperty(globalThis, "localStorage", { value: win.localStorage, configurable: true });
  globalThis.HTMLElement = win.HTMLElement;
  win.scrollTo = () => {};
  win.localStorage.setItem("tuvi.last.v1", JSON.stringify(last));
  win.loadPyodide = () => loadPyodide({ indexURL: join(root, "node_modules", "pyodide") + "/" });
  const fetchStub = async () => ({ ok: true, json: async () => readBundle() });
  win.fetch = fetchStub; globalThis.fetch = fetchStub;
  const RealDate = globalThis.Date;
  const now = new RealDate(); now.setHours(15, 0, 0, 0);
  globalThis.Date = class extends RealDate {
    constructor(...args) { super(...(args.length ? args : [now.getTime()])); }
    static now() { return RealDate.now(); }
  };
  try {
    await import(join(root, "web", "js", "app.js") + "?auto=" + Date.now());
    await waitFor(() => $("#board .cell"));
    assert.equal($("#v-date").value, "2025-05-20");
    assert.equal($("#v-gio").value, "9");
    assert.match($("#board .ci-han").textContent, /Thân · tự động/);
  } finally { globalThis.Date = RealDate; }
});

test("phi hóa: chạm cung để xem đường đi ra, đi vào, cả hai và truy", async () => {
  click($('.fn[data-view="view-la-so"]'));
  const wrap = $("#board-wrap");
  Object.defineProperty(wrap, "clientWidth", { configurable: true, value: 640 });
  Object.defineProperty(wrap, "clientHeight", { configurable: true, value: 640 });
  const realRect = win.HTMLElement.prototype.getBoundingClientRect;
  win.HTMLElement.prototype.getBoundingClientRect = function() {
    if (this === wrap) return {left: 0, top: 0, width: 640, height: 640};
    if (this.classList.contains("cell")) {
      const cells = $$("#board .cell"), i = cells.indexOf(this);
      return {left: (i % 4) * 150, top: Math.floor(i / 4) * 150, width: 140, height: 140};
    }
    return realRect.call(this);
  };
  const change = (id, value) => { const el = $(id); el.value = value; el.dispatchEvent(new win.Event("change", {bubbles: true})); };
  try {
    click($("#btn-phi"));
    assert.equal($("#btn-phi").getAttribute("aria-expanded"), "true");
    assert.equal($("#phi-source").value, "Mệnh");
    assert.equal($("#board .cell.selected").dataset.cung, "Mệnh");
    assert.equal($("#phi-direction").value, "out");
    assert.equal($("#phi-table").value, "luong");
    change("#phi-table", "current");
    assert.equal($("#phi-table").value, "current");
    change("#phi-table", "luong");
    assert.equal($("#phi-table").value, "luong");
    assert.match($("#phi-panel-slot").textContent, /Canh Khoa Thiên Đồng/);
    $("details[data-study=overview]").open = true;
    $("details[data-study=allocation]").open = true;
    $("details[data-study=the-dung]").open = true;
    change("#phi-dung", "Tài bạch");
    assert.equal($("details[data-study=allocation]").open, true);
    assert.match($("details[data-study=allocation]").textContent, /khớp ví dụ Bruce Lee/);
    assert.equal($("#phi-dung").value, "Tài bạch");
    assert.equal($("details[data-study=the-dung]").open, true);
    assert.match($("details[data-study=the-dung]").textContent, /dấu vết đôi một/);
    $("details[data-study=meetings]").open = true;
    change("#phi-scheme", "2");
    assert.equal($("#phi-scheme").value, "2");
    assert.equal($("details[data-study=meetings]").open, true);
    $("details[data-study=dictionary]").open = true;
    change("#phi-symbol", "12");
    assert.match($("details[data-study=dictionary]").textContent, /Phát sinh, có duyên/);
    assert.equal($("details[data-study=dictionary]").open, true);
    change("#phi-table", "current");
    click($("#phi-panel-slot [data-doc-page='11']"));
    assert.equal($(".view.active").id, "view-tai-lieu");
    assert.match($("#doc-title").textContent, /Phi Tinh/);
    assert.equal($("#doc-page").value, "11");
    click($('.fn[data-view="view-la-so"]'));
    assert.equal($$("#phi-lines .phi-path").length, 4);
    assert.equal($$("#board-lines line").length, 0, "không chồng đường tam hợp và phi hóa");
    assert.equal($$("#phi-panel-slot .phi-warning").length, 0);

    const target = $$("#board .cell").find((el) => el.dataset.cung !== "Mệnh").dataset.cung;
    click($$("#board .cell").find((el) => el.dataset.cung === target));
    assert.equal($("#phi-source").value, target);
    assert.equal($$("#phi-lines .phi-path").length, 4);
    change("#phi-direction", "in");
    const incoming = $$("#phi-lines .phi-path").length;
    assert.equal($$("#phi-panel-slot .phi-list > li").length, incoming);
    assert.ok($$("#phi-lines .phi-incoming").length > 0);
    assert.match($("#phi-panel-slot").textContent, /Đi vào/);
    change("#phi-direction", "both");
    const both = $$("#phi-lines .phi-path").length;
    assert.ok(both >= incoming && both >= 4);
    change("#phi-kind", "Kỵ");
    assert.ok($$("#phi-lines .phi-path").length <= both);
    assert.ok($$("#phi-panel-slot .phi-list li b").every((el) => el.textContent === "Kỵ"));

    change("#phi-source", "Mệnh");
    assert.equal($("#board .cell.selected").dataset.cung, "Mệnh", "chọn trong bộ lọc cũng đánh dấu trên lá số");
    const keyboardTarget = $$("#board .cell").find((el) => el.dataset.cung !== "Mệnh");
    const keyboardName = keyboardTarget.dataset.cung;
    keyboardTarget.dispatchEvent(new win.KeyboardEvent("keydown", {key:"Enter", bubbles:true}));
    assert.equal($("#phi-source").value, keyboardName, "chọn bằng bàn phím đồng bộ phi hóa");
    change("#phi-source", "all"); change("#phi-kind", "all");
    assert.equal($$("#phi-lines .phi-path").length, 48, "vẫn có thể chọn toàn đồ");
    assert.equal($("#phi-direction").disabled, true);
    change("#phi-kind", "truy-loc");
    change("#phi-source", "Mệnh");
    assert.match($("#phi-panel-slot").textContent, /Giáo trình Phi Tinh Lương phái bản nội bộ/);
    assert.match($("#phi-panel-slot .phi-list").textContent, /Căn cứ tại điểm nhận.*Mệnh phi Hóa Lộc/s);
    assert.match($("#phi-panel-slot .phi-list").textContent, /Điểm dừng/);
    change("#phi-source", "Năm sinh");
    assert.match($("#phi-panel-slot .phi-list").textContent, /Năm sinh/);
    change("#phi-kind", "all");
    assert.equal($("#phi-source").value, "none");
    assert.equal($$("#phi-lines .phi-path").length, 0);

    const cell = $("#board .cell"); const name = cell.dataset.cung; click(cell);
    assert.equal($("#phi-source").value, name);
    click($("#board .cell.selected"));
    assert.equal($("#phi-source").value, "none");
    assert.equal($$("#phi-lines .phi-path").length, 0);
    click($("#board .cell"));
    assert.equal($$("#board-lines line").length, 0);
    // Lập lá số khác khi chế độ phi hóa đang mở không được giữ nguồn của lá số cũ.
    $("#f-ngay").value = 15; $("#f-thang").value = 8; $("#f-nam").value = 1990; $("#f-lich").value = "duong";
    submit($("#form-birth"));
    assert.equal($("#phi-source").value, "Mệnh", $("#toast").textContent);
    assert.equal($("#board .cell.selected").dataset.cung, "Mệnh");
    click($("[data-phi-close]"));
    assert.equal($$("#phi-lines .phi-path").length, 0);
    assert.ok($$("#board-lines line").length > 0, "đóng phi hóa khôi phục tam hợp/xung chiếu");
    assert.equal($("#btn-phi").getAttribute("aria-expanded"), "false");
  } finally { win.HTMLElement.prototype.getBoundingClientRect = realRect; }
});


test('danh mục cách cục có thể mở, tìm không dấu và xem trang nguồn', async () => {
  click($('.fn[data-view="view-cach"]'));
  const panel=$('#cach-catalog'); panel.open=true;
  await waitFor(() => $('#cach-catalog-results').textContent.includes('mục đánh số'));
  assert.match($('#cach-catalog-results').textContent,/không phải các cách đã khớp/);
  $('#cach-catalog-query').value='song loc giap'; submit($('#cach-catalog-form'));
  await waitFor(() => $('#cach-catalog-results').textContent.includes('Song Lộc giáp Mệnh'));
  assert.match($('#cach-catalog-results').textContent,/PDF 713/);
  $('#cach-catalog-results .source-page').open = true;
  followNamPhaiLink($('#cach-catalog-results [data-doc-page="713"]'), 713);
});

test('danh mục: tách cách còn thiếu, cấu trúc không an được và quy tắc có thể tự xét', async () => {
  click($('.fn[data-view="view-cach"]'));
  $('#cach-catalog').open=true;
  const scope=$('#cach-catalog-scope'), query=$('#cach-catalog-query');
  const choose = value => { scope.value=value; scope.dispatchEvent(new win.Event('change',{bubbles:true})); };
  query.value=''; choose('manual');
  await waitFor(()=>$('#cach-catalog-results').textContent.includes('Tứ chính đồng lâm'));
  assert.equal($$('#cach-catalog-results details').length,10);
  assert.match($('#cach-catalog-results').textContent,/Không thể an/);
  choose('structure');
  await waitFor(()=>$('#cach-catalog-results').textContent.includes('Chỉ cấu trúc'));
  assert.equal($$('#cach-catalog-results details').length,8);
  query.value='truc la tam han'; choose('auto');
  await waitFor(()=>$('#cach-catalog-results').textContent.includes('Sát Phá Lang'));
  assert.equal($$('#cach-catalog-results details').length,1);
  assert.match($('#cach-catalog-results summary').textContent,/PDF 101/);
  assert.doesNotMatch($('#cach-catalog-results').textContent,/Tứ chính đồng lâm/);
});
