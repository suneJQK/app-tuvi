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

after(() => { /* jsdom tự giải phóng cùng process */ });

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
  assert.ok($("#han-strip-slot").innerHTML.includes("ĐV"));
  assert.ok($("#la-so-result").innerHTML.includes("board-legend"));
  assert.ok(!$("#la-so-result").innerHTML.includes("an-sao-index"), "tab Lá số không chứa tài liệu an sao");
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
