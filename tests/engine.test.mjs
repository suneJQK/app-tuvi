// Kiểm thử engine an sao thật (Python qua Pyodide) + các hàm render trên kết quả thật.
// Chạy: npm test   (cần npm install trước)
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPyodide } from "pyodide";
import { JSDOM } from "jsdom";
import { createEngine } from "../web/js/engine.js";
import * as R from "../web/js/render.js";
import { matchNamPhai } from "../web/js/nam-phai.js";
import { NAM_PHAI_RULES } from "../web/js/nam-phai-catalog.js";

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
  const html = R.renderCach(r, "cu");
  assert.ok(html.includes("ev-group") && html.includes("cach-tag"));
  assert.ok(!html.includes("[object Object]"));
  assert.ok(!/"cung"/.test(html), "không hiển thị JSON thô");
  assert.ok(!html.includes("undefined"));
});

test("Cách cục Nam phái đối chiếu được dữ liệu lá số thật và nguồn trang", () => {
  const r = engine.tinhLaSo({ ...BIRTH, nam: 1991, ...VIEW });
  const matched = matchNamPhai(r);
  assert.equal(matched.error, "");
  assert.ok(matched.items.some(x => x.id === "co-nguyet"), "lá số mẫu phải khớp Cơ Nguyệt Đồng Lương");
  assert.ok(matched.sayings.some(x => x.id === "phu-co-am-dan-than"), "lá số mẫu phải khớp phú Cơ Âm Dần Thân");
  for (const item of [...matched.items, ...matched.sayings]) {
    assert.ok(item.evidence.length > 0 && item.pdfPage > 0);
    for (const line of item.evidence) {
      const [star, position] = line.split(" · ");
      assert.ok(r.palaces.some(p => position === `${p.cung} (${p.dia_chi})` &&
        [...p.chinh_tinh,...p.phu_tinh].some(s => s.ten.toLocaleLowerCase('vi-VN') === star.toLocaleLowerCase('vi-VN'))), line);
    }
  }
  assert.match(R.renderCach(r), /Mệnh Lý Thiên Cơ/);
});

test("Nam phái: Sát Phá Lang nằm đúng tam hợp và không lấy nhầm cung Di", () => {
  const r = engine.tinhLaSo({ ...BIRTH, ...VIEW });
  const { items } = matchNamPhai(r);
  const sat = items.find(x => x.id === "sat-pha-lang");
  // Tả ở Tài, Hữu ở Quan. Bộ cũ cho phép chỉ hội chiếu trường hợp Sửu,
  // không được dùng kết quả đó để kết luận hai sao đồng cung theo PDF 641.
  assert.ok(!items.some(x => x.id === "ta-huu-dong-cung"));
  assert.deepEqual(sat.evidence, ["Thất sát · Tài bạch (Dậu)", "Phá quân · Mệnh (Sửu)", "Tham lang · Quan lộc (Tỵ)"]);
  assert.match(R.renderCach(r), /Sát Phá Lang/);
});

test("Nam phái: mỗi quy tắc tự xét có ít nhất một lá số thật, không có sao hay vị trí tự tạo", () => {
  // Bộ dữ liệu tái lập nhỏ: chỉ đầu vào dương lịch, giờ chi, giới tính và một ID
  // đặc trưng. Tính lại toàn bộ bàn số bằng Pyodide, không lưu sẵn kết quả.
  const samples = [
    ['1964-02-22', 'Mùi', 'Nữ', 'liem-trinh-lo-thuong'],
    ['1964-02-27', 'Thìn', 'Nam', 'nhat-nguyet-tang-huy'],
    ['1964-04-10', 'Mùi', 'Nam', 'tai-da-co-quan'],
    ['1964-07-12', 'Dậu', 'Nữ', 'nhat-nguyet-chieu-bich'],
    ['1964-07-17', 'Ngọ', 'Nam', 'duong-da-giap-ky'],
    ['1964-08-09', 'Tuất', 'Nam', 'thien-phu-trieu-vien'],
    ['1964-08-19', 'Thìn', 'Nam', 'co-luong'],
    ['1965-02-23', 'Thân', 'Nữ', 'anh-tinh-nhap-mieu'],
    ['1965-02-27', 'Tý', 'Nữ', 'phong-luu-thai-truong'],
    ['1965-05-01', 'Dần', 'Nam', 'van-ly-vo-van'],
    ['1965-09-23', 'Thân', 'Nam', 'nhat-nguyet-binh-minh'],
    ['1965-10-26', 'Hợi', 'Nam', 'bat-trach-mon'],
    ['1965-11-11', 'Thân', 'Nam', 'cu-co-dong-lam'],
    ['1966-02-24', 'Dậu', 'Nam', 'ma-dau-doi-tien'],
    ['1966-11-28', 'Tỵ', 'Nữ', 'duong-da-diep-tinh'],
    ['1966-11-29', 'Ngọ', 'Nam', 'luong-trung-hoa-cai'],
    ['1967-11-28', 'Sửu', 'Nữ', 'nguyet-chieu-han-dam'],
    ['1968-06-24', 'Dậu', 'Nữ', 'cu-co-dau'],
    ['1968-06-30', 'Mùi', 'Nam', 'loc-cu-no-boc'],
    ['1969-02-09', 'Ngọ', 'Nam', 'nhat-nguyet-dong-lam'],
    ['1969-10-18', 'Hợi', 'Nữ', 'phiem-thuy-dao-hoa'],
    ['1970-05-12', 'Dậu', 'Nữ', 'duong-da-giap-khong'],
    ['1970-10-06', 'Mão', 'Nữ', 'minh-chau'],
    ['1971-03-29', 'Dần', 'Nam', 'quan-than-khanh-hoi'],
    ['1971-05-12', 'Tỵ', 'Nam', 'thach-trung'],
    ['1972-02-27', 'Tý', 'Nữ', 'khoa-minh-loc-am'],
    ['1972-10-26', 'Hợi', 'Nữ', 'nguyet-lang-thien-mon'],
    ['1973-10-04', 'Dậu', 'Nữ', 'minh-loc-am-loc'],
    ['1974-10-15', 'Thìn', 'Nam', 'cuc-huong-ly-minh'],
    ['1975-01-11', 'Thìn', 'Nam', 'cu-nhat'],
    ['1975-05-15', 'Thìn', 'Nữ', 'phu-bat-cung-chu'],
    ['1975-11-02', 'Mùi', 'Nam', 'duong-luong-xuong-loc'],
    ['1979-01-08', 'Sửu', 'Nam', 'quan-tu-tai-da'],
    ['1987-01-22', 'Hợi', 'Nữ', 'hao-cu-loc-vi'],
    ['1987-11-12', 'Dậu', 'Nữ', 'van-luong-chan-ky'],
    ['1991-01-07', 'Thìn', 'Nam', 'khoa-quyen-loc-giap'],
    ['1991-08-01', 'Dần', 'Nam', 'hinh-ky-giap-an'],
    ['1995-01-28', 'Dậu', 'Nam', 'thien-luong-cung-nguyet'],
    ['1995-08-21', 'Dần', 'Nữ', 'nhat-ngo'],
    ['1997-04-13', 'Dần', 'Nữ', 'quan-than-sang-hoi'],
    ['2000-04-11', 'Thân', 'Nữ', 'quyen-tinh-trieu-vien'],
    ['2001-12-13', 'Dần', 'Nữ', 'nguyet-sinh-thuong-hai'],
    ['2006-02-05', 'Ngọ', 'Nữ', 'cu-nhat-cung-chieu'],
    ['2007-07-24', 'Dậu', 'Nữ', 'bach-ho-tang-mon'],
    ['2010-11-19', 'Thân', 'Nam', 'cuc-cu-mao-dau'],
    ['2011-10-11', 'Thìn', 'Nữ', 'phuc-tho'],
    ['2013-12-28', 'Sửu', 'Nam', 'tai-loc-giap-ma'],
    ['2015-08-10', 'Mùi', 'Nữ', 'sat-nguong'],
    ['2016-04-13', 'Tuất', 'Nữ', 'hinh-tu-giap-an'],
    ['2023-11-01', 'Ngọ', 'Nữ', 'nhat-nguyet-tuong-chieu'],
  ];
  const seen = new Set();
  for (const [date, gio_sinh, gioi_tinh, example] of samples) {
    const [nam, thang, ngay] = date.split("-").map(Number);
    const r = engine.tinhLaSo({ ...BIRTH, ...VIEW, ngay, thang, nam, gio_sinh, gioi_tinh });
    const { items, sayings, error } = matchNamPhai(r);
    assert.equal(error, "");
    assert.ok(items.some(it => it.id === example), `${date} ${gio_sinh}: thiếu ${example}`);
    assert.equal(new Set(items.map(it => it.id)).size, items.length, "không đếm lặp một cách");
    const stars = new Set(r.palaces.flatMap(p => [...p.chinh_tinh, ...p.phu_tinh]
      .map(s => `${s.ten} · ${p.cung} (${p.dia_chi})`)));
    for (const it of [...items, ...sayings]) {
      for (const line of [...it.evidence, ...(it.breaking?.evidence || [])]) {
        assert.ok(stars.has(line), `${date}: ${it.id} – ${line}`);
      }
    }
    for (const it of items) seen.add(it.id);
  }
  const auto = [...NAM_PHAI_RULES.values()].filter(r => !r.limitation);
  assert.deepEqual(seen, new Set(auto.map(r => r.id)), "cần kiểm tra lại khả năng an sao nếu quy tắc không còn khớp");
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
  assert.ok(strip.includes("ĐV") && strip.includes("L.tháng") && strip.includes("L.giờ"));
});

test("mỗi ô cung có đủ 5 khu vực cố định, đúng thứ tự, kể cả khi trống", () => {
  const r = engine.tinhLaSo({ ...BIRTH, ...VIEW });
  const dom = new JSDOM(`<div id="board">${R.renderBoard(r, null)}</div>`);
  const doc = dom.window.document;
  const cells = [...doc.querySelectorAll("#board .cell")];
  assert.equal(cells.length, 12);
  const exact = [[".cell-top", 1], [".cell-tags", 1], [".cell-stars", 1], [".cell-luu", 1], [".cell-foot2", 1]];
  for (const cell of cells) {
    const zones = [...cell.children].map((el) => `.${el.classList[0]}`);
    assert.deepEqual(zones, exact.map(([cls]) => cls), `${cell.dataset.cung}: đủ và đúng thứ tự khu vực`);
    for (const [cls, n] of exact) assert.equal(cell.querySelectorAll(cls).length, n, `${cell.dataset.cung} ${cls}`);
    // Chân ô luôn là 3 mục cố định: Đại vận · Tràng sinh · Tiểu vận.
    const foot = [...cell.querySelectorAll(".cell-foot2 > span")];
    assert.equal(foot.length, 3);
    assert.match(foot[0].textContent, /^ĐV /, `${cell.dataset.cung}: chân ô trái là đại vận`);
    assert.equal(foot[1].getAttribute("title"), "Tràng sinh");
    assert.equal(foot[2].getAttribute("title"), "Tiểu vận");
  }
  // Dòng nhãn và dòng lưu luôn được render, kể cả cung không có Tuần/Triệt hay hạn.
  const plain = cells.find((c) => !c.querySelector(".cell-tags").textContent.trim());
  assert.ok(plain, "phải có cung không nhãn để kiểm tra giữ chỗ");
  assert.ok(plain.querySelector(".cell-luu"));
  dom.window.close();
});

test("nhãn hạn trên cung và dải hạn dùng dạng ngắn L./T.vận, tên đầy đủ nằm ở tooltip", () => {
  const r = engine.tinhLaSo({ ...BIRTH_1996, nam_xem: 2026, thang_xem: 2, ngay_xem: 17, gio_xem: 5 });
  const tags = R.hanTags(r);
  const dom = new JSDOM(`<div id="board">${R.renderBoard(r, null)}</div><div id="strip">${R.renderHanStrip(r)}</div>`);
  const doc = dom.window.document;
  const cases = [
    ["tieu_van", "T.vận", "Tiểu vận"],
    ["luu_nien_nam", "L.năm", "Lưu niên (Chi năm)"],
    ["luu_nguyet", "L.tháng", "Lưu nguyệt (tháng âm)"],
    ["luu_nhat", "L.ngày", "Lưu nhật (ngày xem)"],
    ["luu_nien_dai_van", "LNĐV", "Lưu niên Đại vận"],
    ["luu_thoi", "L.giờ", "Lưu thời (giờ xem)"],
  ];
  for (const [key, short, full] of cases) {
    const cell = [...doc.querySelectorAll("#board .cell")].find((p) => p.dataset.cung === tags[key]);
    assert.ok(cell, `không tìm thấy cung ${key}`);
    const tag = [...cell.querySelectorAll(".cell-tags .han-tag")].find((el) => el.textContent === short);
    assert.ok(tag, `${key}: thiếu nhãn ${short}`);
    assert.equal(tag.getAttribute("title"), full, `${key}: tooltip phải là tên đầy đủ`);
    assert.ok([...doc.querySelectorAll("#strip .han-chip b")].some((b) => b.textContent === short), `dải hạn: ${short}`);
  }
  for (const old of ["TV", "LN", "LNg", "LNh", "LT", "Tiểu vận", "Lưu niên", "Lưu nguyệt", "Lưu nhật"]) {
    assert.ok(![...doc.querySelectorAll("#board .cell-tags .han-tag, #strip .han-chip b")].some((el) => el.textContent === old), `không còn nhãn dài ${old}`);
  }
  dom.window.close();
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

test("đủ G TÝ đến G HỢI (lưu thời) ở đúng 12 cung, kể cả khi không chọn giờ", () => {
  for (const gio of [null, 5]) {
    const r = engine.tinhLaSo({ ...BIRTH_1996, nam_xem: 2026, thang_xem: 2, ngay_xem: 4, gio_xem: gio });
    const hours = r.han.luu_thoi.bang;
    assert.equal(hours[0].cung_ten, "Mệnh");
    const dom = new JSDOM(`<div id="board">${R.renderBoard(r, null)}</div>`);
    const doc = dom.window.document;
    const markers = [...doc.querySelectorAll("#board .cell .luu-thoi")];
    assert.equal(markers.length, 12);
    assert.equal(doc.querySelector('[data-cung="Mệnh"] .luu-thoi').textContent.trim(), "G TÝ");
    for (const [i, item] of hours.entries()) {
      const cell = [...doc.querySelectorAll("#board .cell")].find((p) => p.dataset.cung === item.cung_ten);
      const label = cell.querySelector(".luu-thoi");
      assert.equal(label.textContent.trim(), `G ${R.CHI[i].toLocaleUpperCase("vi-VN")}`);
      assert.equal(!!label.querySelector("b.cur"), gio === i + 1);
      const first = r.palaces.find((p) => p.cung === hours[0].cung_ten);
      const current = r.palaces.find((p) => p.cung === item.cung_ten);
      assert.equal(current.cung_so, (first.cung_so - 1 + i) % 12 + 1);
    }
    dom.window.close();
  }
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

test("cân lượng cộng đủ năm, tháng, ngày, giờ âm và hiển thị từng thành phần", () => {
  const input = { ...BIRTH, ngay: 1, thang: 1, nam: 1984, duong_lich: false, gio_sinh: "Tý", ...VIEW };
  const r = engine.tinhLaSo(input);
  assert.equal(r.summary.can_chi_nam, "Giáp Tý");
  assert.deepEqual(r.summary.can_luong_chi_tiet, { nam: 12, thang: 6, ngay: 5, gio: 16, tong_chi: 39, text: "3 lượng 9 chỉ" });
  assert.equal(r.summary.can_luong, "3 lượng 9 chỉ");
  const html = R.renderBirthCalculation(r);
  assert.match(html, /12 chỉ/); assert.match(html, /39 chỉ/);
  const viDu = engine.tinhLaSo({ ...input, ngay: 24, thang: 10, nam: 2000, gio_sinh: "Dần" });
  assert.equal(viDu.summary.can_chi_nam, "Canh Thìn");
  assert.equal(viDu.summary.can_luong, "4 lượng 6 chỉ");
  const khacGio = engine.tinhLaSo({ ...input, gio_sinh: "Sửu" });
  assert.equal(khacGio.summary.can_luong, "2 lượng 9 chỉ");
  const khacGioiVaNamXem = engine.tinhLaSo({ ...input, gioi_tinh: "Nữ", nam_xem: 2030, thang_xem: 1, ngay_xem: 1 });
  assert.deepEqual(khacGioiVaNamXem.summary.can_luong_chi_tiet, r.summary.can_luong_chi_tiet);
});

test("cân lượng tương đương cho cùng ngày nhập dương, âm và tháng nhuận", () => {
  for (const [day, month, year, ld, lm, ly, leap] of [[1, 1, 1990, 5, 12, 1989, false], [22, 3, 2023, 1, 2, 2023, true]]) {
    const base = { ...BIRTH, ...VIEW, gio_sinh: "Tý" };
    const solar = engine.tinhLaSo({ ...base, ngay: day, thang: month, nam: year, duong_lich: true });
    const lunar = engine.tinhLaSo({ ...base, ngay: ld, thang: lm, nam: ly, duong_lich: false, thang_nhuan: leap });
    assert.deepEqual(solar.summary.can_luong_chi_tiet, lunar.summary.can_luong_chi_tiet);
    assert.deepEqual(solar.summary.lai_nhan_chi_tiet, lunar.summary.lai_nhan_chi_tiet);
    if (leap) {
      assert.equal(lunar.birth.am_lich.nhuan, true);
      const regular = engine.tinhLaSo({ ...base, ngay: ld, thang: lm, nam: ly, duong_lich: false, thang_nhuan: false });
      assert.deepEqual(lunar.summary.can_luong_chi_tiet, regular.summary.can_luong_chi_tiet);
      assert.match(R.renderBirthCalculation(lunar), /tháng 2 nhuận âm/);
    }
  }
});

test("Lai nhân cung ứng với Can năm và duy nhất một nhãn Thân trên bàn", () => {
  const expected = ["Tuất", "Dậu", "Thân", "Mùi", "Ngọ", "Tỵ", "Thìn", "Mão", "Dần", "Hợi"];
  for (let i = 0; i < 10; i++) {
    const r = engine.tinhLaSo({ ...BIRTH, ...VIEW, ngay: 1, thang: 1, nam: 1984 + i, duong_lich: false });
    const lai = r.summary.lai_nhan_chi_tiet;
    assert.equal(lai.dia_chi, expected[i]);
    assert.equal(lai.can_chi.split(" ")[0], r.summary.can_chi_nam.split(" ")[0]);
    assert.equal(r.palaces.find((p) => p.dia_chi === lai.dia_chi).cung, lai.cung);
    assert.ok(R.renderSummaryCenter(r).includes(lai.cung));
    const board = R.renderBoard(r, null);
    assert.equal((board.match(/‹Thân›/g) || []).length, 1);
    assert.equal((board.match(/class="flag than"/g) || []).length, 0);
  }
});

test("Quan Phù vòng Thái Tuế và Quan Phủ vòng Bác Sĩ riêng biệt cả khi đồng cung", () => {
  for (const input of [
    { ngay: 1, thang: 1, nam: 1986, duong_lich: false, gio_sinh: "Tý", gioi_tinh: "Nữ" },
    { ngay: 15, thang: 8, nam: 1990, duong_lich: true, gio_sinh: "Ngọ", gioi_tinh: "Nam" },
  ]) {
    const r = engine.tinhLaSo({ ...BIRTH, ...VIEW, ...input });
    const phu = r.an_sao.find((d) => d.ten === "Quan phủ");
    const phuThaiTue = r.an_sao.find((d) => d.ten === "Quan phù");
    assert.match(phu.he, /Bác Sĩ/); assert.match(phuThaiTue.he, /Thái Tuế/);
    for (const doc of [phu, phuThaiTue]) {
      assert.equal(doc.vi_tri.length, 1);
      const p = r.palaces.find((p) => p.cung === doc.vi_tri[0].cung);
      assert.ok(p.phu_tinh.some((s) => s.ten === doc.ten));
      assert.equal(r.sao.find((s) => s.ten === doc.ten).cung[0].cung, p.cung);
      assert.ok(R.renderAnSaoDetail(r, doc.ten).includes(doc.he));
    }
    if (input.nam === 1986) {
      assert.equal(phu.vi_tri[0].cung, phuThaiTue.vi_tri[0].cung);
      const board = R.renderBoard(r, null);
      assert.match(board, /Quan phủ/); assert.match(board, /Quan phù/);
    } else assert.notEqual(phu.vi_tri[0].cung, phuThaiTue.vi_tri[0].cung);
  }
});

test("vòng Tràng Sinh đủ thứ tự, tài liệu và danh bạ khớp bàn số cho cả hai chiều", () => {
  const names = ["Tràng sinh", "Mộc dục", "Quan đới", "Lâm quan", "Đế vượng", "Suy", "Bệnh", "Tử", "Mộ", "Tuyệt", "Thai", "Dưỡng"];
  for (const gender of ["Nam", "Nữ"]) {
    const r = engine.tinhLaSo({ ...BIRTH, ...VIEW, gioi_tinh: gender });
    const start = r.palaces.find((p) => p.trang_sinh === names[0]);
    const direction = gender === "Nam" ? 1 : -1; // Canh là can dương
    for (const [i, name] of names.entries()) {
      const p = r.palaces.find((p) => p.cung_so === (start.cung_so - 1 + direction * i + 120) % 12 + 1);
      assert.equal(p.trang_sinh, name, `${name}: ${gender}`);
      const doc = r.an_sao.find((d) => d.ten === name);
      assert.equal(doc.vi_tri[0].cung, p.cung);
      assert.ok(doc.vi_du.includes(`Tràng Sinh tại ${start.dia_chi}`));
      assert.ok(r.sao.some((s) => s.ten === name && s.cung[0].cung === p.cung));
    }
  }
});

test("chưa vào Đại vận vẫn tính và hiển thị Tiểu vận, Lưu niên năm", () => {
  const r = engine.tinhLaSo({ ...BIRTH, ngay: 1, thang: 1, nam: 2026, gio_sinh: "Tý", nam_xem: 2026, thang_xem: 12, ngay_xem: 5 });
  assert.equal(r.van.dai_van_hien_tai, null);
  assert.ok(r.han.tieu_van.cung && r.han.luu_nien.cung_nam_ten);
  assert.equal(R.hanTags(r).tieu_van, r.han.tieu_van.cung);
  assert.equal(R.hanTags(r).luu_nien_nam, r.han.luu_nien.cung_nam_ten);
  assert.ok(R.renderHanCards(r).includes(r.han.tieu_van.cung));
  assert.ok(R.renderHanStrip(r).includes(r.han.luu_nien.cung_nam_ten));
});

test("Tứ trụ và năm sinh hiển thị nhất quán khi nhập cùng ngày âm, dương", () => {
  for (const [day, month, year, ld, lm, ly, leap] of [[1, 1, 1990, 5, 12, 1989, false], [22, 3, 2023, 1, 2, 2023, true]]) {
    const solar = engine.tinhLaSo({ ...BIRTH, ...VIEW, ngay: day, thang: month, nam: year, duong_lich: true });
    const lunar = engine.tinhLaSo({ ...BIRTH, ...VIEW, ngay: ld, thang: lm, nam: ly, duong_lich: false, thang_nhuan: leap });
    assert.deepEqual(lunar.chart.van.tu_tru_sinh, solar.chart.van.tu_tru_sinh);
    assert.deepEqual(lunar.chart.van.tu_tru, solar.chart.van.tu_tru);
    if (year !== ly) assert.match(R.renderSummaryCenter(lunar), /1990 DL \(1989 AL\)/);
  }
});

test("phi hóa lá số thật: đủ 48 đường và vị trí 10 Can bảng Bắc phái", async () => {
  const { buildPhiHoa } = await import("../web/js/phi-hoa.js");
  for (let year = 1984; year < 1994; year++) {
    const result = engine.tinhLaSo({ ...BIRTH, nam: year, ...VIEW });
    const g = buildPhiHoa(result);
    assert.deepEqual(g.errors, [], `năm ${year}: ${g.errors.join('; ')}`);
    assert.equal(g.edges.length, 48);
    assert.ok(g.edges.every(e => e.to));
    assert.equal(g.natal.length, 4);
  }
});
