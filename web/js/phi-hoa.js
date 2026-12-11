// Phi cung Tứ hóa: bảng tra của Tra cứu Tử Vi, độc lập với an Tứ hóa năm sinh.
// https://tracuutuvi.com/tu-hoa-phi-tinh.html
export const PHI_HOA_TABLE = Object.freeze({
  "Giáp": ["Liêm trinh", "Phá quân", "Vũ khúc", "Thái Dương"],
  "Ất": ["Thiên cơ", "Thiên lương", "Tử vi", "Thái âm"],
  "Bính": ["Thiên đồng", "Thiên cơ", "Văn xương", "Liêm trinh"],
  "Đinh": ["Thái âm", "Thiên đồng", "Thiên cơ", "Cự môn"],
  "Mậu": ["Tham lang", "Thái âm", "Hữu bật", "Thiên cơ"],
  "Kỷ": ["Vũ khúc", "Tham lang", "Thiên lương", "Văn Khúc"],
  "Canh": ["Thái Dương", "Vũ khúc", "Thái âm", "Thiên đồng"],
  "Tân": ["Cự môn", "Thái Dương", "Văn Khúc", "Văn xương"],
  "Nhâm": ["Thiên lương", "Tử vi", "Tả phù", "Vũ khúc"],
  "Quý": ["Phá quân", "Cự môn", "Thái âm", "Tham lang"],
});
// Bảng in tại trang 13 giáo trình; giữ bảng cũ làm mặc định để không đổi kết quả âm thầm.
export const LUONG_TABLE = Object.freeze({ ...PHI_HOA_TABLE,
  "Canh": ["Thái Dương", "Vũ khúc", "Thiên đồng", "Thái âm"],
});
export const PHI_TABLES = Object.freeze({ current: PHI_HOA_TABLE, luong: LUONG_TABLE });
export const HOA_TYPES = ["Lộc", "Quyền", "Khoa", "Kỵ"];
const norm = (s) => String(s || "").normalize("NFC").trim().toLocaleLowerCase("vi-VN");

/** Một cạnh là can của cung phát -> sao hóa -> cung sao tọa. */
export function buildPhiHoa(result, tableId = "current") {
  const table = PHI_TABLES[tableId] || PHI_HOA_TABLE;
  const palaces = result.palaces || [];
  const positions = new Map();
  for (const p of palaces) {
    for (const star of [...(p.chinh_tinh || []), ...(p.phu_tinh || [])]) {
      const key = norm(star.ten);
      if (!key) continue;
      if (!positions.has(key)) positions.set(key, new Set());
      positions.get(key).add(p.cung);
    }
  }
  const errors = [];
  const makeEdge = (from, can, star, hoa) => {
    const places = [...(positions.get(norm(star)) || [])];
    if (places.length !== 1) {
      errors.push(`${from}: ${star} ${places.length ? "xuất hiện ở nhiều cung" : "không có trên lá số"}`);
      return { from, can, star, hoa, to: null, self: false };
    }
    return { from, can, star, hoa, to: places[0], self: from === places[0] };
  };
  const edges = [];
  for (const p of palaces) {
    const can = String(p.can_chi || "").trim().split(/\s+/)[0];
    const stars = table[can];
    if (!stars) { errors.push(`${p.cung}: không xác định được Can cung`); continue; }
    stars.forEach((star, i) => edges.push(makeEdge(p.cung, can, star, HOA_TYPES[i])));
  }
  const yearCan = String(result.summary?.can_chi_nam || "").trim().split(/\s+/)[0];
  const natal = (table[yearCan] || []).map((star, i) => makeEdge("Năm sinh", yearCan, star, HOA_TYPES[i]));
  if (natal.length !== 4) errors.push("Không xác định được Can năm sinh");
  return { edges, natal, errors, palaces };
}

/** Các cung phi cùng Lộc vào cùng sao; Kỵ chỉ cần nhập cùng cung. */
export function chaseGroups(graph, type) {
  const groups = new Map();
  for (const edge of graph.edges.filter((e) => e.hoa === type && e.to)) {
    const key = type === "Lộc" ? `${edge.to}|${norm(edge.star)}` : edge.to;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(edge);
  }
  return [...groups.values()].filter((edges) => new Set(edges.map((e) => e.from)).size >= 2);
}

/**
 * Minh họa Lộc chuyển Kỵ / Kỵ chuyển Kỵ theo điều kiện Truy Lộc, Truy Kỵ
 * của Lương phái. Nguồn khác các cung đã đi qua: Lộc phải cùng sao;
 * Kỵ chỉ cần cùng cung. Dừng khi thiếu nguồn truy, tự Kỵ, hoặc lặp cung.
 */
export function traceChase(graph, start, type, { authorizedStart = false } = {}) {
  const first = (start === "Năm sinh" ? graph.natal : graph.edges).find((e) => e.from === start && e.hoa === type);
  if (!first?.to) return { start, type, steps: [], reason: "Thiếu vị trí sao để tính" };
  const steps = [{ ...first, stage: `Hóa ${type}`, supporters: [] }];
  const seen = new Set([start]);
  let edge = first;
  let initial = true;
  for (let i = 0; i < 13; i++) {
    const target = edge.to;
    if (!target) return { start, type, steps, reason: "Thiếu vị trí sao để tính" };
    // Tự Lộc vẫn cho phép chuyển Kỵ tại bước khởi đầu; tự Kỵ luôn dừng.
    if (edge.from === target && edge.hoa === "Kỵ") return { start, type, steps, reason: "Tự Hóa Kỵ: dừng tại cung" };
    if (seen.has(target) && !(initial && edge.self && type === "Lộc")) return { start, type, steps, reason: "Gặp lại cung đã qua: dừng vòng lặp" };
    // Một cung vừa nhận chuyển Kỵ có tự Kỵ: dừng ngay cả khi có nguồn truy.
    const selfKy = !initial && graph.edges.find((candidate) => candidate.from === target && candidate.hoa === "Kỵ" && candidate.to === target);
    const seenBefore = new Set(seen);
    seen.add(target);
    const triggerStar = edge.star;
    const other = graph.edges.filter((candidate) => candidate.hoa === type && candidate.to === target &&
      !seenBefore.has(candidate.from) &&
      (type === "Kỵ" || norm(candidate.star) === norm(triggerStar)));
    const natal = start !== "Năm sinh" && graph.natal.find((n) => n.hoa === type && n.to === target &&
      (type === "Kỵ" || norm(n.star) === norm(triggerStar)));
    const automatic = initial && (authorizedStart || start === "Năm sinh" || start === "Mệnh" || (type === "Lộc" && edge.self));
    const reasons = [];
    if (initial && authorizedStart && start !== "Mệnh" && start !== "Năm sinh") reasons.push("Cung được chọn làm Thể/Dụng");
    if (initial && start === "Năm sinh") reasons.push(`Hóa ${type} năm sinh`);
    if (initial && start === "Mệnh") reasons.push(`Mệnh phi Hóa ${type}`);
    if (initial && type === "Lộc" && edge.self) reasons.push("Tự Hóa Lộc");
    if (other.some((e) => e.from === target && e.self)) reasons.push(`Tự Hóa ${type} cùng điểm nhận`);
    if (other.some((e) => e.from !== target)) reasons.push(`Truy ${type}${type === "Lộc" ? " cùng sao" : " cùng cung"}`);
    if (natal) reasons.push(`Hóa ${type} năm sinh tại điểm nhận`);
    steps[steps.length - 1].supporters = [...other, ...(natal ? [natal] : [])];
    steps[steps.length - 1].activation = reasons;
    if (selfKy) {
      steps.push({ ...selfKy, stage: "Tự Hóa Kỵ", supporters: [] });
      return { start, type, steps, reason: "Tự Hóa Kỵ: dừng tại cung" };
    }
    if (!automatic && !other.length && !natal) {
      return { start, type, steps, reason: `Không có nguồn Truy ${type}${type === "Lộc" ? " cùng sao" : " cùng cung"}` };
    }
    const next = graph.edges.find((e) => e.from === target && e.hoa === "Kỵ");
    if (!next?.to) return { start, type, steps, reason: "Thiếu Hóa Kỵ của cung nhận" };
    steps.push({ ...next, stage: "Chuyển Kỵ", supporters: [] });
    edge = next;
    initial = false;
  }
  return { start, type, steps, reason: "Dừng an toàn sau 12 cung" };
}
