// Kiểm thử engine an sao thật (Python qua Pyodide) + các hàm render trên kết quả thật.
// Chạy: npm test   (cần npm install trước)
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPyodide } from "pyodide";
import { createEngine } from "../web/js/engine.js";
import * as R from "../web/js/render.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const engineDir = join(root, "engine");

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

let engine;
before(async () => {
  engine = await createEngine({
    loadPyodide,
    indexURL: join(root, "node_modules", "pyodide") + "/",
    bundle: readBundle(),
  });
});

const BIRTH = { ten: "Test", ngay: 15, thang: 8, nam: 1990, gio_sinh: "Ngọ", gioi_tinh: "Nam", duong_lich: true, time_zone: 7 };
const VIEW = { nam_xem: 2026, thang_xem: 11, ngay_xem: 24, gio_xem: 5 };

test("lập lá số: đủ 12 cung, bàn số 4x4 không trùng ô", () => {
  const r = engine.tinhLaSo({ ...BIRTH, ...VIEW });
  assert.equal(r.palaces.length, 12);
  const cells = new Set(r.palaces.map((p) => `${p.vi_tri.row}-${p.vi_tri.column}`));
  assert.equal(cells.size, 12);
  for (const p of r.palaces) {
    assert.ok(p.vi_tri.row >= 1 && p.vi_tri.row <= 4 && p.vi_tri.column >= 1 && p.vi_tri.column <= 4);
  }
  assert.equal(r.palaces.filter((p) => p.than_cu).length, 1);
  assert.ok(r.palaces.some((p) => p.cung === "Mệnh"));
  assert.equal(r.summary.cung_menh, "Sửu");
  assert.equal(r.summary.so_sao > 50, true);
});

const BIRTH_1996 = { ten: "", ngay: 11, thang: 11, nam: 1996, gio_sinh: "Tý", gioi_tinh: "Nam", duong_lich: true, time_zone: 7 };

test("Đấu quân & Lưu nguyệt đúng ví dụ: nam 11/11/1996 giờ Tý, tháng 1 âm 2026 ở Dậu (Phu thê)", () => {
  // 17/02/2026 dương = mồng 1 tháng Giêng âm năm 2026
  const r = engine.tinhLaSo({ ...BIRTH_1996, nam_xem: 2026, thang_xem: 2, ngay_xem: 17, gio_xem: 5 });
  assert.equal(r.han.dau_quan.dau_quan_sinh_dia_chi, "Mão");   // 1/10 âm 1996, giờ Tý
  assert.equal(r.han.dau_quan.dia_chi, "Dậu");
  assert.equal(r.han.dau_quan.cung_ten, "Phu thê");
  assert.equal(r.han.luu_nguyet.thang_am, 1);
  assert.equal(r.han.luu_nguyet.cung_ten, "Phu thê");
  assert.equal(r.han.luu_nguyet.bang[1].cung_ten, "Huynh đệ"); // tháng 2 thuận sang Tuất
  assert.equal(r.han.luu_nguyet.bang[1].dia_chi, "Tuất");
});

test("Lưu nhật: mồng 1 tại cung Lưu nguyệt, mỗi ngày một cung thuận, ngày 13 quay lại cung cũ", () => {
  const r = engine.tinhLaSo({ ...BIRTH_1996, nam_xem: 2026, thang_xem: 2, ngay_xem: 17, gio_xem: 5 });
  const bang = r.han.luu_nhat.bang;
  assert.equal(bang[0].cung_ten, "Phu thê");
  assert.equal(bang[1].dia_chi, "Tuất");
  assert.equal(bang[12].cung_ten, "Phu thê");
  assert.equal(r.han.luu_nhat.ngay_am, 1);
});

test("Lưu thời: tại cung Lưu nhật, Tý = cung Lưu nhật, mỗi canh giờ một cung", () => {
  const r = engine.tinhLaSo({ ...BIRTH_1996, nam_xem: 2026, thang_xem: 2, ngay_xem: 17, gio_xem: 5 });
  const bang = r.han.luu_thoi.bang;
  assert.equal(bang[0].gio, "Tý");
  assert.equal(bang[0].cung_ten, "Phu thê");
  assert.equal(bang[1].gio, "Sửu");
  assert.equal(bang[1].dia_chi, "Tuất");          // Phu thê (Dậu) thuận một cung
  assert.equal(bang[1].cung_ten, "Huynh đệ");
  assert.equal(r.han.luu_thoi.cung_ten, "Phúc đức"); // giờ Thìn (idx 4) từ Dậu -> Sửu = Phúc đức
});

test("không xem giờ thì không chọn cung Lưu thời; không xem ngày thì không có Lưu nguyệt/nhật", () => {
  const r = engine.tinhLaSo({ ...BIRTH_1996, nam_xem: 2026, thang_xem: 2, ngay_xem: 17, gio_xem: null });
  assert.equal(r.han.luu_thoi.cung_ten, null);
  assert.equal(r.han.luu_thoi.bang.length, 12);
  assert.ok(r.han.luu_nhat);
  const r2 = engine.tinhLaSo({ ...BIRTH, nam_xem: 2026, thang_xem: null, ngay_xem: null, gio_xem: null });
  assert.ok(!r2.han.luu_nhat);
  assert.ok(!r2.han.luu_nguyet);
});

test("Lưu niên năm: 10 dòng đều có cung (đã sửa lỗi tra cung của engine gốc)", () => {
  const r = engine.tinhLaSo({ ...BIRTH, ...VIEW });
  assert.equal(r.van.rows.length, 10);
  for (const row of r.van.rows) {
    assert.ok(row.luu_nien_nam.cung, `năm ${row.nam} thiếu cung`);
    assert.ok(row.luu_nien_dai_van.cung && row.tieu_van.cung);
  }
  assert.ok(r.van.dai_van_hien_tai && r.van.dai_van_hien_tai.cung, "phải có Đại vận hiện tại");
  assert.equal(r.van.dai_van_hien_tai.cung, "Điền trạch");
  assert.equal(r.van.dai_van_hien_tai.tuoi_bat_dau, 36);
  // 2026 là năm Bính Ngọ -> cung Ngọ
  const y2026 = r.van.rows.find((x) => x.nam === 2026);
  assert.equal(y2026.luu_nien_nam.dia_chi, "Ngọ");
  assert.equal(y2026.luu_nien_nam.can_chi, "Bính Ngọ");
  assert.equal(y2026.luu_nien_nam.cung_can_chi, "Nhâm Ngọ");
});

test("Cách Cục, danh bạ sao, quan hệ cung đều có dữ liệu", () => {
  const r = engine.tinhLaSo({ ...BIRTH, ...VIEW });
  assert.ok(Array.isArray(r.cach_cuc.items));
  assert.ok(r.sao.length > 20);
  const tuVi = r.sao.find((s) => s.ten === "Tử vi");
  assert.ok(tuVi && tuVi.cung.length >= 1);
  const rel = r.relations["Mệnh"];
  assert.equal(rel.tam_hop.length, 2);
  assert.equal(rel.xung_chieu.length, 1);
  assert.equal(rel.nhi_hop.length, 1);
  assert.equal(rel.giap_cung.length, 2);
});

test("lịch tháng xem: đủ ô ngày, có ngày âm và Can Chi ngày", () => {
  const r = engine.tinhLaSo({ ...BIRTH, ...VIEW, thang_lich: { nam: 2026, thang: 11 } });
  const lich = r.han.lich_thang;
  assert.equal(lich.thang, 11);
  assert.equal(lich.so_ngay, 30);
  const days = lich.tuan.flat().filter(Boolean);
  assert.equal(days.length, 30);
  assert.equal(days[0].ngay, 1);
  assert.ok(days[0].can_chi && days[0].am >= 1 && days[0].am <= 30);
  const html = R.renderLichThang(r);
  assert.equal((html.match(/data-ngay=/g) || []).length, 30);
  assert.ok(html.includes("cur"));
});

test("hạn giờ: bảng 12 canh giờ có Can Chi giờ và cách tính từng bước", () => {
  const r = engine.tinhLaSo({ ...BIRTH_1996, nam_xem: 2026, thang_xem: 2, ngay_xem: 17, gio_xem: 5 });
  const lt = r.han.luu_thoi;
  assert.equal(lt.bang.length, 12);
  assert.equal(lt.gio_label, "Giáp Thìn");
  assert.deepEqual(lt.bang.map((x) => x.gio_so), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.equal(new Set(lt.bang.map((x) => x.cung_ten)).size, 12);
  assert.equal(r.han.luu_nhat.can_chi, "Nhâm Tuất");
  assert.equal(r.han.cach_tinh.length, 6);
  assert.match(r.han.cach_tinh[4].noi_dung, /giờ Thìn → cung Sửu/);
  const html = R.renderHanGio(r);
  assert.equal((html.match(/data-gio=/g) || []).length, 12);
  assert.ok(html.includes("gio-chip cur"));
});

test("Cách cục: bằng chứng có cấu trúc dễ đọc (nhóm, mức khớp, tên sao có dấu)", () => {
  const r = engine.tinhLaSo({ ...BIRTH, ...VIEW });
  const item = r.cach_cuc.items.find((x) => x.kind === "cach_cuc");
  assert.ok(item.groups.length >= 1);
  const rel = item.groups.find((g) => /Tam phương/.test(g.title));
  assert.ok(rel, "phải có nhóm bằng chứng theo quan hệ cung");
  assert.match(rel.note, /khớp \d+\/\d+/);
  assert.ok(rel.items.every((x) => typeof x.text === "string" && x.text.length > 3));
  assert.ok(rel.items.every((x) => !/[a-z]{4,} [a-z]{3,}/.test(x.text)), "không còn tên sao dạng không dấu");
  for (const mod of r.cach_cuc.items.filter((x) => x.kind === "modifier")) {
    assert.ok(mod.groups.some((g) => g.title === "Yếu tố phá cách"));
  }
  const html = R.renderCach(r);
  assert.ok(html.includes("ev-group") && html.includes("cach-tag"));
  assert.ok(!html.includes("[object Object]"));
  assert.ok(!/"cung"/.test(html), "không hiển thị JSON thô");
  assert.ok(!html.includes("undefined"));
});

test("tài liệu an sao: mọi sao trên lá số đều có cách an kèm ví dụ và vị trí", () => {
  const r = engine.tinhLaSo({ ...BIRTH, ...VIEW });
  assert.ok(r.an_sao.length >= 100);
  const tuVi = r.an_sao.find((d) => d.ten === "Tử vi");
  assert.ok(tuVi.he.includes("Tử Vi tinh hệ"));
  assert.match(tuVi.cong_thuc, /Cục số/);
  assert.match(tuVi.vi_du, /Tử Vi tại/);
  assert.ok(tuVi.vi_tri.length >= 1 && tuVi.vi_tri_text.includes("("));
  for (const doc of r.an_sao) {
    assert.ok(doc.nguyen_tac && doc.cong_thuc, `thiếu tài liệu: ${doc.ten}`);
    assert.ok(doc.vi_tri_text, `thiếu vị trí: ${doc.ten}`);
  }
  const hoa = r.an_sao.filter((d) => ["Hóa lộc", "Hóa quyền", "Hóa khoa", "Hóa kỵ"].includes(d.ten));
  assert.equal(hoa.length, 4);
  assert.ok(hoa.every((d) => d.he === "Tứ Hóa" && d.cong_thuc.includes("Giáp")));
  // Sao trên lá số không còn là liên kết sang tài liệu.
  const board = R.renderBoard(r, "Mệnh");
  assert.ok(!board.includes("data-star="));
  const detail = R.renderAnSaoDetail(r, "Tử vi");
  assert.ok(detail.includes("Cách an sao Tử vi") && detail.includes("as-formula") && detail.includes("Vị trí đang an"));
  const index = R.renderAnSaoIndex(r);
  assert.ok(index.includes("Tài liệu an sao") && index.includes('data-an-sao="Lộc tồn"'));
});

test("đầu vào sai báo lỗi tiếng Việt", () => {
  assert.throws(() => engine.tinhLaSo({ ...BIRTH, ngay: 31, thang: 2, ...VIEW }), /Ngày sinh không hợp lệ/);
  assert.throws(() => engine.tinhLaSo({ ...BIRTH, gio_sinh: "Xyz", ...VIEW }), /gio_sinh/);
});

test("âm lịch được đổi đúng (không báo lỗi, có Chi năm)", () => {
  const r = engine.tinhLaSo({ ...BIRTH, duong_lich: false, ...VIEW });
  assert.equal(r.chart.input.lich, "Âm lịch");
  assert.ok(r.summary.can_chi_nam.includes("Canh"));
});

test("các hàm render chạy trên kết quả thật và có escape HTML", () => {
  const r = engine.tinhLaSo({ ...BIRTH, ten: "<img src=x onerror=alert(1)>", ...VIEW });
  const html = [
    R.renderSummary(r), R.renderBoard(r, "Mệnh"), R.renderPalaceDetail(r, "Mệnh"),
    R.renderHanCards(r), R.renderVanTable(r), R.renderCach(r), R.renderSao(r, "tử"),
    R.renderHanStrip(r), R.renderHanGio(r), R.renderCachTinh(r), R.renderLichThang(r),
    R.renderAnSaoIndex(r), R.renderAnSaoDetail(r, "Tử vi"),
  ].join("\n");
  assert.ok(html.length > 2000);
  assert.ok(!html.includes("<img src=x"), "tên người dùng phải được escape");
  assert.ok(html.includes("Lưu nguyệt") && html.includes("Lưu nhật") && html.includes("Lưu thời"));
  assert.equal((R.renderBoard(r, "Mệnh").match(/class="cell /g) || []).length, 12);
});

test("sao trên bàn: chính tinh riêng, sao tốt bên trái, hung tinh bên phải", () => {
  const r = engine.tinhLaSo({ ...BIRTH, ...VIEW });
  for (const p of r.palaces) {
    for (const c of p.chinh_tinh) assert.equal(c.kind, "chinh");
    for (const f of p.phu_tinh) assert.ok(["tot", "hung"].includes(f.kind), `${p.cung}: ${f.ten}`);
  }
  const all = r.palaces.flatMap((p) => p.phu_tinh);
  const kinh = all.find((s) => s.ten === "Kình dương");
  if (kinh) assert.equal(kinh.kind, "hung");
  const tauThu = all.find((s) => s.ten === "Tấu thư");
  if (tauThu) assert.equal(tauThu.kind, "tot");
  // Bàn số gọn; sao đầy đủ nằm trong bảng cung (ô giữa khi chạm): chính tinh, sao tốt, hung tinh.
  const cung = R.renderPalaceCenter(r, "Mệnh");
  assert.ok(cung.includes("Chính tinh:") && cung.includes("Sao tốt (") && cung.includes("Hung tinh ("));
  assert.ok(R.renderBoard(r, "Mệnh").includes("center-palace"));
  const strip = R.renderHanStrip(r);
  assert.ok(strip.includes("ĐV") && strip.includes("LNg") && strip.includes("LT"));
});

test("trên từng cung hiển thị tháng âm (Lưu nguyệt), ngày âm (Lưu nhật) và giờ (Lưu thời)", () => {
  const r = engine.tinhLaSo({ ...BIRTH_1996, nam_xem: 2026, thang_xem: 2, ngay_xem: 17, gio_xem: 5 });
  const marks = R.luuMarksByCung(r);
  const thang = Object.values(marks).flatMap((m) => m.thang.map((x) => x.n));
  assert.equal(thang.length, 12);
  assert.equal(marks["Phu thê"].thang[0].n, 1);       // tháng 1 âm ở Phu thê (Dậu)
  assert.equal(marks["Phu thê"].thang[0].cur, true);
  const ngay = Object.values(marks).flatMap((m) => m.ngay.map((x) => x.n));
  assert.ok(ngay.length >= 29);
  const gio = Object.values(marks).flatMap((m) => m.gio);
  assert.equal(gio.length, 12);
  const html = R.renderBoard(r, "Mệnh");
  assert.equal((html.match(/class="luu-line"/g) || []).length, 12);
  assert.ok(html.includes("c-name") && html.includes("c-canchi"));
});

test("ngày âm hợp lệ, ngày âm sai và tháng nhuận được phân biệt", () => {
  const base = { ...BIRTH, duong_lich: false, nam: 2023, thang: 2, nam_xem: 2026, thang_xem: 2, ngay_xem: 17 };
  const last = engine.tinhLaSo({ ...base, ngay: 30 });
  assert.deepEqual(last.birth.duong_lich_ngay, { ngay: 21, thang: 3, nam: 2023 });
  assert.throws(() => engine.tinhLaSo({ ...base, ngay: 31 }), /âm lịch không hợp lệ/);
  assert.throws(() => engine.tinhLaSo({ ...base, ngay: 30, thang_nhuan: true }), /âm lịch không hợp lệ/);
  assert.throws(() => engine.tinhLaSo({ ...base, ngay: 1, nam: 2024, thang_nhuan: true }), /âm lịch không hợp lệ/);
  const regular = engine.tinhLaSo({ ...base, ngay: 1 });
  const leap = engine.tinhLaSo({ ...base, ngay: 1, thang_nhuan: true });
  const equivalent = engine.tinhLaSo({ ...base, ngay: 22, thang: 3, duong_lich: true });
  assert.deepEqual(regular.birth.duong_lich_ngay, { ngay: 20, thang: 2, nam: 2023 });
  assert.deepEqual(leap.birth.duong_lich_ngay, { ngay: 22, thang: 3, nam: 2023 });
  assert.equal(leap.birth.am_lich.nhuan, true);
  assert.equal(equivalent.birth.am_lich.nhuan, true);
  assert.equal(leap.birth.can_chi_ngay, equivalent.birth.can_chi_ngay);
  assert.equal(leap.chart.thien_ban.gio_sinh, equivalent.chart.thien_ban.gio_sinh);
  assert.deepEqual(leap.palaces, equivalent.palaces);
  assert.match(R.renderSummaryCenter(leap), /nhuận/);
});

test("tháng âm thường và tháng nhuận liền kề có số ngày riêng", () => {
  const r = engine.tinhLaSo({ ...BIRTH_1996, nam_xem: 2023, thang_xem: 2, ngay_xem: 20 });
  assert.equal(r.han.luu_nhat.bang.length, 30);
  assert.equal(r.han.luu_nhat.bang.at(-1).duong, "2023-03-21");
  const leap = engine.tinhLaSo({ ...BIRTH_1996, nam_xem: 2023, thang_xem: 3, ngay_xem: 22, thang_lich: { nam: 2023, thang: 3 } });
  assert.equal(leap.han.luu_nhat.bang.length, 29);
  assert.equal(leap.han.luu_nhat.thang_nhuan, true);
  assert.equal(leap.han.luu_nhat.bang.at(-1).duong, "2023-04-19");
  assert.match(R.renderLichThang(leap), /nhuận/);
  assert.match(R.renderLuuBang(leap), /tháng 2 nhuận/);
});

test("trẻ chưa vào đại vận vẫn lập được lá số", () => {
  const r = engine.tinhLaSo({ ...BIRTH, ngay: 1, thang: 1, nam: 2025, nam_xem: 2026, thang_xem: 2, ngay_xem: 17 });
  assert.equal(r.palaces.length, 12);
  assert.equal(r.van.dai_van_hien_tai, null);
  assert.equal(r.van.rows.length, 0);
  assert.ok(r.han.luu_nhat);
});

test("cùng ngày sinh trước Tết nhập dương và âm cho cùng tuổi và vận hạn", () => {
  const solar = { ...BIRTH, ngay: 1, thang: 1, nam: 1990, duong_lich: true };
  const lunar = { ...BIRTH, ngay: 5, thang: 12, nam: 1989, duong_lich: false };
  for (const year of [2023, 2024, 2026]) {
    const view = { nam_xem: year, thang_xem: 11, ngay_xem: 1, gio_xem: 2 };
    const a = engine.tinhLaSo({ ...solar, ...view });
    const b = engine.tinhLaSo({ ...lunar, ...view });
    assert.equal(a.van.tuoi, year - 1989 + 1);
    assert.deepEqual(a.van, b.van, `vận hạn năm ${year} phải giống nhau`);
    assert.deepEqual(a.han.dai_van, b.han.dai_van);
    assert.deepEqual(a.han.luu_nguyet, b.han.luu_nguyet);
  }
});

test("cột lịch đúng thứ cho mọi ngày, bao gồm Chủ nhật đầu tháng", () => {
  for (const [year, month] of [[2026, 11], [2026, 2], [2024, 2], [2025, 12]]) {
    const r = engine.tinhLaSo({ ...BIRTH, ...VIEW, thang_lich: { nam: year, thang: month } });
    for (const week of r.han.lich_thang.tuan) {
      week.forEach((day, col) => { if (day) assert.equal(day.thu, col, `${day.duong}: sai cột`); });
    }
    if (year === 2026 && month === 11) assert.equal(r.han.lich_thang.tuan[0][0].ngay, 1);
  }
});

test("giải thích Ngũ Thử Độn khớp Can giờ Tý", () => {
  const r = engine.tinhLaSo({ ...BIRTH_1996, nam_xem: 2026, thang_xem: 2, ngay_xem: 17, gio_xem: 1 });
  assert.match(r.han.luu_nhat.can_chi, /^Nhâm /);
  assert.equal(r.han.luu_thoi.gio_label, "Canh Tý");
  assert.match(r.han.cach_tinh[5].noi_dung, /Đinh\/Nhâm khởi Canh Tý/);
  assert.doesNotMatch(R.renderCachTinh(r), /cùng Can với ngày/);
});

test("ngày xem trước ngày sinh hoặc năm xem trước năm sinh bị từ chối", () => {
  const born = { ...BIRTH, ngay: 20, thang: 5, nam: 2025 };
  assert.throws(() => engine.tinhLaSo({ ...born, nam_xem: 2025, thang_xem: 5, ngay_xem: 19 }), /trước ngày sinh/);
  assert.throws(() => engine.tinhLaSo({ ...born, nam_xem: 2024, thang_xem: null, ngay_xem: null }), /trước ngày sinh/);
  const r = engine.tinhLaSo({ ...born, nam_xem: 2025, thang_xem: 5, ngay_xem: 20 });
  assert.equal(r.palaces.length, 12);
});

test("mặc định năm xem theo năm dương của ngày sinh âm trước Tết", () => {
  const r = engine.tinhLaSo({ ...BIRTH, ngay: 5, thang: 12, nam: 1989, duong_lich: false });
  assert.equal(r.chart.viewing.year, 1990);
  assert.equal(r.van.tuoi, 2);
});
