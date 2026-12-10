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

test("ô giữa lá số có Tứ trụ, Cân lương và bảng cân lượng + Lai nhân cung dưới bàn số", async () => {
  const center = $("#board .center").textContent;
  assert.ok(center.includes("Tứ trụ"), "phải hiển thị Tứ trụ");
  assert.ok(center.includes("Cân lương") && center.includes("lạng"), "phải hiển thị cân lương dạng x lạng y chỉ");
  assert.ok(center.includes("Lai nhân cung") || center.includes("Mệnh / Thân"), "ô giữa có thông tin lá số");
  const cl = $("#can-luong-slot");
  assert.ok(cl.textContent.includes("Cân lương (xưng cốt)"));
  assert.ok(cl.innerHTML.includes("Lai nhân cung"));
  assert.ok(/Lai nhân cung: <b>[^—]/.test(cl.innerHTML), "Lai nhân cung phải có tên cung, không phải '—'");
  assert.ok(cl.textContent.includes("Thiên can trùng"), "phải giải thích: cung có Thiên can trùng năm sinh");
  assert.ok(cl.innerHTML.includes("cl-table"));
  assert.ok(!/undefined|NaN/.test(cl.textContent), "không được có undefined/NaN");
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

test("tài liệu an sao là mục riêng, chọn sao hiện cách an", async () => {
  click($('.fn[data-view="view-an-sao"]'));
  await wait(50);
  assert.ok($$(".as-chip").length >= 100);
  click($('.as-chip[data-an-sao="Tử vi"]'));
  await wait(50);
  const detail = $("#an-sao-detail");
  assert.ok(detail && detail.textContent.includes("Cách an sao Tử vi"));
  assert.ok(detail.textContent.includes("Công thức") && detail.textContent.includes("Vị trí đang an"));

  // chạm sao trên bàn số cũng mở đúng tài liệu ở mục riêng
  click($('.fn[data-view="view-la-so"]'));
  await wait(50);
  click($('#board [data-star="Lộc tồn"]'));
  await waitFor(() => $(".view.active")?.id === "view-an-sao");
  assert.ok($("#an-sao-detail")?.textContent.includes("Lộc tồn"));
});

test("nút Lá số mới mở form trống", async () => {
  click($("#btn-new"));
  await wait(50);
  assert.ok(!$("#form-birth").classList.contains("hidden"));
  assert.equal($("#f-ten").value, "");
});
