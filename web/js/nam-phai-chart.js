// Các quy ước dùng chung khi đọc bàn số gốc, không phụ thuộc thứ tự mảng palaces.
export const BRANCHES = ['Tý','Sửu','Dần','Mão','Thìn','Tỵ','Ngọ','Mùi','Thân','Dậu','Tuất','Hợi'];
export const STEMS = ['Giáp','Ất','Bính','Đinh','Mậu','Kỷ','Canh','Tân','Nhâm','Quý'];
export const norm = value => String(value ?? '').normalize('NFC').trim().toLowerCase()
  .replace(/\s+/g, ' ').replace(/kị/g, 'kỵ').replace(/tị/g, 'tỵ').replace(/hoá/g, 'hóa').replace(/hoả/g, 'hỏa')
  .replace(/^thiên diêu$/, 'thiên riêu').replace(/^thiên hỉ$/, 'thiên hỷ');
export const yes = (values, value) => values.some(v => norm(v) === norm(value));
const branches = new Map(BRANCHES.map(chi => [norm(chi), chi]));
const lucHop = {Tý:'Sửu',Sửu:'Tý',Dần:'Hợi',Hợi:'Dần',Mão:'Tuất',Tuất:'Mão',Thìn:'Dậu',Dậu:'Thìn',Tỵ:'Thân',Thân:'Tỵ',Ngọ:'Mùi',Mùi:'Ngọ'};

// Thuật ngữ PDF 100–101. Trong cặp Không Kiếp, sao Không an NGƯỢC theo giờ
// (PDF 27, 701) là Địa Không của engine, không phải Thiên Không an theo năm.
export const VAN = ['Văn xương','Văn khúc'];
export const TA_HUU = ['Tả phù','Hữu bật'];
export const KHOI_VIET = ['Thiên khôi','Thiên việt'];
export const LUC_CAT = [...TA_HUU, ...VAN, ...KHOI_VIET];
export const CAT_HOA = ['Hóa khoa','Hóa quyền','Hóa lộc'];
export const GOOD = ['Lộc tồn', ...CAT_HOA, ...LUC_CAT];
export const TU_SAT = ['Kình dương','Đà la','Hỏa tinh','Linh tinh'];
export const KHONG_KIEP = ['Địa không','Địa kiếp'];
export const LUC_SAT = [...TU_SAT, ...KHONG_KIEP];
export const SAT_KY = [...LUC_SAT, 'Hóa kỵ'];
export const NHAT_NGUYET = ['Thái dương','Thái âm'];

// Chỉ dùng cho điều kiện vượng độ trong sách, KHÔNG thay bảng dac_tinh trên lá số.
// Theo thứ tự BRANCHES, M = miếu, V = vượng, Đ = đắc, B = bình, H = hãm, - = không an.
const mainRanks = {
  //             Tý Sử Dầ Mã Th Tỵ Ng Mù Th Dậ Tu Hợ   PDF
  'tử vi':      'B M V V Đ V M M V V Đ V', // 102–103
  'thiên cơ':   'M H Đ V B B M H Đ V B B', // 151
  'thái dương': 'H H V M V V V Đ Đ B H H', // 194
  'vũ khúc':    'V M Đ B M B V M Đ B M B', // 233
  'thiên đồng': 'V H B B B M H H V B B M', // 270
  'liêm trinh': 'B B M B B H B B M B B H', // 302
  'thiên phủ':  'M M M Đ M Đ V M Đ V M Đ', // 342
  'thái âm':    'M M V H H H H H B V V M', // 372
  'tham lang':  'V M B B M H V M B B M H', // 408
  'cự môn':     'V H M M H V V H M M H V', // 447
  'thiên tướng':'M M M H Đ Đ M Đ M H Đ Đ', // 484
  'thiên lương':'M V M M M H M V H Đ M H', // 513
  'thất sát':   'V M M V M B V M M V M B', // 549
  'phá quân':   'M V Đ H V B M V Đ H V B', // 584
};
const ranks = {
  ...mainRanks,
  'văn xương':  'Đ M H B Đ M H B Đ M H B', // 615
  'văn khúc':   'Đ M H V Đ M H V Đ M H V', // 630
  'kình dương': 'H M - H M - H M - H M -', // 664
  'đà la':      '- M H - M H - M H - M H', // 677
  'hỏa tinh':   'H Đ M B H Đ M B H Đ M B', // 683
  'linh tinh':  'H Đ M B H Đ M B H Đ M B', // 694
  'hóa lộc':    'H B M H B Đ H B M H B Đ', // 730
  'hóa khoa':   'B M Đ Đ Đ Đ V Đ V H Đ B', // 753
};
const rankTable = new Map(Object.entries(ranks).map(([name, row]) => [name, row.split(' ')]));

export const needs = (names, area) => names.map(name => ({name, area}));
export const placeName = p => `${p.cung} (${p.dia_chi})`;
export const khongVong = p => [p?.tuan === true && 'Tuần', p?.triet === true && 'Triệt'].filter(Boolean).join(' và ');

export function chartContext(result) {
  const raw = result?.palaces;
  if (!Array.isArray(raw) || raw.length !== 12) return {error:'Thiếu 12 cung để đối chiếu.'};
  const byBranch = new Map(), chiOf = new Map(), positions = new Map();
  for (const p of raw) {
    const chi = branches.get(norm(p?.dia_chi));
    if (!chi || byBranch.has(chi) || !p.cung || !Array.isArray(p.chinh_tinh) || !Array.isArray(p.phu_tinh))
      return {error:'Thiếu địa chi hoặc danh sách sao của các cung; chưa thể đối chiếu.'};
    byBranch.set(chi, p);
    chiOf.set(p, chi);
    for (const star of [...p.chinh_tinh, ...p.phu_tinh]) {
      const key = norm(star?.ten);
      if (!key) return {error:'Thiếu tên sao trên lá số; chưa thể đối chiếu.'};
      // null = sao bị an ở nhiều cung. Không dùng để chứng minh cả có lẫn không có.
      if (!positions.has(key)) positions.set(key, {palace:p, name:star.ten});
      else if (positions.get(key)?.palace !== p) positions.set(key, null);
    }
  }
  const palace = (...names) => {
    const found = raw.filter(p => yes(names, p.cung));
    return found.length === 1 ? found[0] : null;
  };
  const menh = palace('Mệnh');
  if (!menh) return {error:'Không xác định duy nhất cung Mệnh.'};
  const branchOf = p => chiOf.get(p);
  const branch = branchOf(menh);
  const thans = raw.filter(p => p.than_cu === true);
  const than = thans.length === 1 ? thans[0] : null;
  const thanMenh = than && than !== menh ? [menh, than] : [menh];
  const house = (offset, center = menh) => {
    if (!center) return null;
    const idx = BRANCHES.indexOf(branchOf(center));
    return byBranch.get(BRANCHES[(idx + offset + 12) % 12]);
  };
  const around = center => center ? [center, house(4,center), house(8,center), house(6,center)] : [];
  const sides = center => center ? [house(-1,center), house(1,center)] : [];
  const m = [menh], tamChieu = [house(4),house(8)], tamHop = [menh,...tamChieu];
  const four = around(menh), opposite = [house(6)], hop = [byBranch.get(lucHop[branch])];
  // Một số bản ghi cũ chỉ có tên Thiên Không của sách. Khi engine trả về
  // cả hai sao thì KHÔNG lấy sao an theo năm thay cho Địa Không theo giờ.
  const khongTheoSach = positions.has('địa không') ? 'Địa không' : 'Thiên không';
  const position = name => positions.get(norm(name))?.palace;
  const at = (area, name) => {
    const p = position(name);
    return p && area.includes(p) ? p : null;
  };
  const all = (area, names) => names.every(name => at(area, name));
  const any = (area, names) => names.filter(name => at(area, name));
  const none = (area, names) => names.every(name => positions.get(norm(name)) !== null && !at(area, name));
  const split = (area, a, b) => all(area, [a,b]) && position(a) !== position(b);
  const flank = (a,b,center = menh) => split(sides(center),a,b);
  const rank = (name, codes) => {
    const p = position(name);
    const value = rankTable.get(norm(name))?.[BRANCHES.indexOf(branchOf(p))];
    return !!value && codes.includes(value);
  };
  const mainIn = (p, codes) => !!p?.chinh_tinh.length && p.chinh_tinh.every(s => rank(s.ten,codes));
  const noMain = p => !!p && !p.chinh_tinh.length && none([p], Object.keys(mainRanks));
  const primary = name => menh.chinh_tinh.length === 1 && norm(menh.chinh_tinh[0].ten) === norm(name) && !!at(m,name);
  const good = any(four, GOOD);
  const plusGood = () => needs(good.slice(0,1), four);
  const birth = result.birth || {};
  const canChi = String(result.summary?.can_chi_nam || birth.can_chi_nam || '').trim();
  const [can] = canChi.split(/\s+/);
  const year = STEMS.find(s => norm(s) === norm(can));
  const gender = birth.gioi_tinh ?? result.summary?.gioi_tinh;
  const hourName = branches.get(norm(birth.gio_sinh));
  const hourNumber = Number.isInteger(birth.gio_sinh_so) ? BRANCHES[birth.gio_sinh_so-1] : null;
  const hour = hourName && hourNumber && hourName !== hourNumber ? null : hourName || hourNumber;

  // Một điều kiện bắt buộc không có bằng chứng thì loại cả nhánh, không chỉ bỏ dòng đó.
  const proof = required => {
    const lines = new Set();
    for (const {name, area} of required) {
      const p = at(area,name);
      if (!p) return null;
      lines.add(`${positions.get(norm(name)).name} · ${placeName(p)}`);
    }
    return [...lines];
  };
  return {raw, byBranch, branch, branchOf, palace, menh, m, than, thanMenh, house, around, sides,
    tamChieu, tamHop, four, opposite, hop, position, at, all, any, none, split, flank, rank,
    mainIn, noMain, primary, good, plusGood, canChi, year, gender, hour, khongTheoSach, proof};
}
