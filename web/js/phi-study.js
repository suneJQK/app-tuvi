// Công cụ khảo sát phi hóa. Các thống kê chỉ tính các cạnh được liệt kê,
// không thay thế toàn bộ quy tắc luận của giáo trình.
const norm = s => String(s || '').normalize('NFC').trim().toLocaleLowerCase('vi-VN');
const CHI = ['Tý','Sửu','Dần','Mão','Thìn','Tỵ','Ngọ','Mùi','Thân','Dậu','Tuất','Hợi'];

export function palaceAxes(graph) {
  const byChi = new Map(graph.palaces.map(p => [norm(String(p.can_chi || '').trim().split(/\s+/).at(-1)), p.cung]));
  return CHI.slice(0, 6).map((chi, i) => [byChi.get(norm(chi)), byChi.get(norm(CHI[i + 6]))]).filter(a => a.every(Boolean));
}

export function overview(graph) {
  return graph.palaces.map(p => ({ palace: p.cung, loc: graph.edges.filter(e => e.hoa === 'Lộc' && e.to === p.cung),
    ky: graph.edges.filter(e => e.hoa === 'Kỵ' && e.to === p.cung), natal: graph.natal.filter(e => e.to === p.cung && ['Lộc','Kỵ'].includes(e.hoa)) }));
}

export function sameStarMeetings(graph) {
  const groups = new Map();
  for (const e of [...graph.edges, ...graph.natal]) {
    if (!e.to || !['Lộc','Kỵ'].includes(e.hoa)) continue;
    const key = `${norm(e.to)}|${norm(e.star)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(e);
  }
  return [...groups.values()].filter(g => g.some(e => e.hoa === 'Lộc') && g.some(e => e.hoa === 'Kỵ'));
}

// Chỉ liệt kê Quyền đồng sao tại các điểm đã nằm trên dòng Lộc.
// Không tự cho phép Quyền kích hoạt thêm bước chuyển Kỵ.
export function quyenOnLoc(graph, trace) {
  return trace.steps.map(step => ({ step, sources: [...graph.edges, ...graph.natal].filter(e =>
    e.hoa === 'Quyền' && e.to && e.to === step.to && norm(e.star) === norm(step.star)) }));
}

export function theDungLinks(graph, the, dung) {
  if (!the || !dung || !graph.palaces.some(p => p.cung === the) || !graph.palaces.some(p => p.cung === dung)) return [];
  return graph.edges.filter(e => ['Lộc','Kỵ'].includes(e.hoa) && ((e.from === the && e.to === dung) || (e.from === dung && e.to === the)));
}

/** Xuyến liên đôi một, quyền khởi của cung được chọn (giáo trình tr. 18–20).
 * Giữ nguyên từng dấu vết, không cộng số hóa/luận đoán tự động. */
export function theDungPaths(graph, the, dung, trace) {
  if (!the || !dung || the === dung || !graph.palaces.some(p => p.cung === the) || !graph.palaces.some(p => p.cung === dung)) return [];
  const axes = palaceAxes(graph), opposite = axes.find(a => a.includes(the))?.find(p => p !== the);
  return ['Lộc', 'Kỵ'].map(type => {
    const a = trace(graph, the, type, {authorizedStart: true});
    const b = trace(graph, dung, type, {authorizedStart: true});
    const receives = t => [...new Set(t.steps.map(e => e.to).filter(Boolean))];
    const ap = receives(a), bp = receives(b);
    return { type, theTrace: a, dungTrace: b, dungToThe: bp.includes(the), theToDung: ap.includes(dung),
      shared: ap.filter(p => bp.includes(p)), oppositeThe: type === 'Kỵ' && opposite && bp.includes(opposite) ? opposite : null };
  });
}

const NGA = { 'Mệnh':'ngã', 'Tài bạch':'ngã', 'Quan lộc':'ngã', 'Điền trạch':'ngã', 'Tật ách':'ngã',
  'Huynh đệ':'ngã', 'Phúc đức':'tha', 'Thiên di':'tha', 'Phu thê':'tha', 'Phụ mẫu':'tha', 'Tử tức':'tha', 'Nô bộc':'tha' };
export function palaceSide(name, scheme = '1') {
  if (name === 'Năm sinh') return 'niên hóa';
  if (scheme === '2' && name === 'Huynh đệ') return 'tha';
  if (scheme === '2' && name === 'Phúc đức') return 'ngã';
  return NGA[name] || 'chưa phân';
}

// Từ khóa biên soạn ngắn theo phụ lục, không phải luận giải cá nhân.
export const SYMBOLS = [
  ['Cung','Mệnh','Tính cách, năng khiếu, cách suy nghĩ.',84],
  ['Cung','Huynh đệ','Anh em, tích góp, thành tựu sự nghiệp.',84],
  ['Cung','Phu thê','Hôn nhân, tình duyên; xem thêm duyên và tài bạch.',85],
  ['Cung','Tử tức','Con cái, cấp dưới, học trò, hậu vận.',85],
  ['Cung','Tài bạch','Kiếm tiền, quản lý và sử dụng tiền mặt.',86],
  ['Cung','Tật ách','Cơ thể, hình dáng, sức khỏe.',86],
  ['Cung','Thiên di','Quan hệ, danh tiếng xã hội và di chuyển.',86],
  ['Cung','Nô bộc','Giao hữu, cạnh tranh và thực tế đời sống hôn nhân.',87],
  ['Cung','Quan lộc','Nghề nghiệp, công việc, quản lý và quyền chức.',87],
  ['Cung','Điền trạch','Đất đai, nhà cửa, quê hương và tài sản.',88],
  ['Cung','Phúc đức','Hưởng thụ tinh thần, sở thích và tu dưỡng.',88],
  ['Cung','Phụ mẫu','Cha mẹ, người trên, học hành và bằng cấp.',88],
  ['Hóa','Lộc','Phát sinh, có duyên, vui thích.',89],
  ['Hóa','Quyền','Tráng thịnh, quản lý, thành tựu.',89],
  ['Hóa','Khoa','Văn chất, lý trí, ôn hòa.',89],
  ['Hóa','Kỵ','Thu tàng, chấp trước, ra sức.',89],
  ...[['Tử vi',91,'Tôn quý, đứng đầu; tượng đồ vật tinh vi, quý giá.'],
      ['Thiên cơ',92,'Tư duy, tính toán, mưu kế và sắp xếp.'],
      ['Thái Dương',95,'Ánh sáng, sự rộng lượng, hoạt động và thông tin.'],
      ['Vũ khúc',97,'Chính tài, tiền bạc, tài chính và tính cương nghị.'],
      ['Thiên đồng',98,'Phúc tinh, phúc và tượng về quái lý.'],
      ['Liêm trinh',100,'Pháp luật, tranh chấp; cũng có tượng tài nghệ.'],
      ['Thiên phủ',102,'Kho Lộc, tích trữ và hình tượng đất đai.'],
      ['Thái âm',102,'Điền trạch, nhà cửa, gia đình và vẻ dịu dàng.'],
      ['Tham lang',104,'Tình cảm, tài nghệ, nghệ thuật và nghề khéo.'],
      ['Cự môn',106,'Lời nói, nghi ngờ và tranh luận; cũng có tượng ẩm thực.'],
      ['Thiên tướng',108,'Ấn, chức vụ, y thực và hòa giải.'],
      ['Thiên lương',108,'Ấm tinh, bậc trưởng bối và sự che chở.'],
      ['Thất sát',110,'Dũng mãnh, quả quyết, kim loại và máy móc lớn.'],
      ['Phá quân',110,'Biến động, hao tổn; vận tải và kho hàng.'],
      ['Tả phù',111,'Trợ giúp, tham mưu và hòa giải.'],
      ['Hữu bật',111,'Trợ giúp, cơ trí và giải quyết tranh chấp.'],
      ['Văn xương',112,'Khoa bảng, thanh danh, văn chương và giấy tờ.'],
      ['Văn Khúc',113,'Tài hoa, văn học, lời nói và giao tiếp.']]
    .map(([name,page,meaning]) => ['Sao', name, meaning, page]),
];

const edgeKey = e => `${e.from}|${e.hoa}|${e.to}|${norm(e.star)}`;
const isUnresolved = t => !!t.ambiguousJoin || !t.steps.length || /vòng lặp|thiếu|an toàn/i.test(t.reason);

/** Hợp Lộc cùng tinh diệu vào đường Lộc đã đang chuyển Kỵ. Một Lộc riêng lẻ
 * có thể không tự khởi nhưng đi theo khi gặp bước chuyển đã kích hoạt. */
export function joinLocTraces(traces) {
  const out = traces.map(t => ({...t, steps:[...t.steps]}));
  // Mỗi vòng chỉ ghép các nguồn còn đứng riêng, tránh lặp vô hạn.
  for (let round = 0; round < traces.length; round++) {
    let changed = false;
    for (let i = 0; i < out.length; i++) {
      const t = out[i];
      if (t.steps.length !== 1 || !/^Không có nguồn Truy Lộc/.test(t.reason)) continue;
      const first = t.steps[0];
      const candidates = [];
      for (let j = 0; j < out.length; j++) {
        if (i === j) continue;
        const other = out[j];
        for (let k = 1; k < other.steps.length - 1; k++) {
          const step = other.steps[k];
          if (step.to === first.to && norm(step.star) === norm(first.star)) {
            const suffix = other.steps.slice(k + 1);
            candidates.push({suffix, reason:other.reason, parent:other.start});
          }
        }
      }
      if (!candidates.length) continue;
      const signatures = new Set(candidates.map(c => JSON.stringify([c.suffix.map(edgeKey), c.reason])));
      if (signatures.size !== 1) { out[i] = {...t, ambiguousJoin:true}; continue; }
      const c = candidates[0];
      out[i] = {...t, ambiguousJoin:false, steps:[{...first, joinedTo:c.parent}, ...c.suffix], reason:c.reason};
      changed = true;
    }
    if (!changed) break;
  }
  return out;
}

/** Phân bổ nguồn đến điểm dừng theo các đường đã hợp. Trường hợp vòng lặp
 * hoặc thiếu dữ liệu không ép về một cung. Kỵ chuyển không tính lần hai,
 * nhưng tự Kỵ tại điểm dừng vẫn là một nguồn trong Phương viên. */
export function phuongVien(graph, trace) {
  const starts = ['Năm sinh', ...graph.palaces.map(p => p.cung)];
  const types = {};
  for (const type of ['Lộc','Kỵ']) {
    const rawTraces = starts.map(start => trace(graph, start, type));
    const traces = type === 'Lộc' ? joinLocTraces(rawTraces) : rawTraces;
    const transfers = new Set(type === 'Kỵ' ? traces.flatMap(t => t.steps.slice(1).filter(e => e.stage === 'Chuyển Kỵ' && !e.self).map(edgeKey)) : []);
    // Không khử các cạnh thuộc dòng lặp hoặc thiếu dữ liệu: chưa thể quyết định
    // chúng là hóa độc lập hay chỉ là chuyển mà không mất nguồn trong vòng.
    const ambiguous = new Set(type === 'Kỵ' ? traces.filter(isUnresolved).flatMap(t => t.steps.map(edgeKey)) : []);
    const sources = traces.map(t => ({ trace:t, first:t.steps[0], ambiguous: !!t.steps[0] && ambiguous.has(edgeKey(t.steps[0])),
      excluded: type === 'Kỵ' && !!t.steps[0] && !ambiguous.has(edgeKey(t.steps[0])) && transfers.has(edgeKey(t.steps[0])) }));
    const allocated = sources.filter(s => !s.excluded && !s.ambiguous && !isUnresolved(s.trace)).map(s => ({...s, terminal:s.trace.steps.at(-1).to}));
    const unresolved = sources.filter(s => !s.excluded && (s.ambiguous || isUnresolved(s.trace)));
    types[type] = {sources, allocated, unresolved, excluded:sources.filter(s => s.excluded)};
  }
  return graph.palaces.map(p => ({ palace:p.cung, loc:types['Lộc'].allocated.filter(s => s.terminal === p.cung),
    ky:types['Kỵ'].allocated.filter(s => s.terminal === p.cung) })).reduce((out,row) => { out.rows.push(row); return out; }, { rows:[], types });
}

/** Đếm nguồn chứng minh trên hai dấu vết được chọn, không tự coi tất cả 12 cung
 * đều phát động. Tự hóa loại khỏi tổng; Kỵ đã là cạnh chuyển chỉ tính một lần. */
export function countPathSources(path) {
  const traces = [path.theTrace, path.dungTrace];
  const transfer = new Set(path.type === 'Kỵ' ? traces.flatMap(t => t.steps.slice(1).map(edgeKey)) : []);
  const candidates = traces.flatMap(t => [t.steps[0], ...t.steps.flatMap(s => s.supporters || [])]).filter(Boolean);
  const unique = new Map();
  for (const e of candidates) {
    if (e.hoa !== path.type || !e.to || e.self || transfer.has(edgeKey(e))) continue;
    unique.set(edgeKey(e), e);
  }
  return { sources:[...unique.values()], transfers: [...transfer], incomplete: traces.some(isUnresolved) };
}

/** Các ví dụ định danh trong mục 16; không suy cát hung cho tổ hợp khác. */
export function meetingExamples(group) {
  const dest = group[0]?.to;
  const has = (hoa, from) => group.some(e => e.hoa === hoa && e.from === from);
  const examples = [
    ['Điền trạch','Mệnh','Huynh đệ',1], ['Điền trạch','Mệnh','Nô bộc',2],
    ['Điền trạch','Nô bộc','Mệnh',3], ['Điền trạch','Nô bộc','Thiên di',4],
    ['Điền trạch','Huynh đệ','Mệnh',5], ['Nô bộc','Tài bạch','Mệnh',6],
    ['Nô bộc','Phu thê','Mệnh',7], ['Điền trạch','Mệnh','Nô bộc',8],
    ['Tài bạch','Phụ mẫu','Nô bộc',9], ['Phụ mẫu','Mệnh','Nô bộc',10],
  ];
  return examples.filter(([to,loc,ky]) => to === dest && has('Lộc',loc) && has('Kỵ',ky)).map(x => x[3]);
}
