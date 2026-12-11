import { overview, palaceAxes, sameStarMeetings, quyenOnLoc, theDungLinks, theDungPaths, palaceSide, SYMBOLS, phuongVien, countPathSources, meetingExamples, joinLocTraces } from "./phi-study.js";
import { buildPhiHoa, chaseGroups, HOA_TYPES, PHI_TABLES, traceChase } from "./phi-hoa.js";

const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const docRef = page => `<button type="button" class="btn small-btn" data-doc-page="${Number(page) + 2}">Đọc giáo trình tr. ${Number(page)}</button>`;
const desc = (e) => `${e.from} (${e.can}) → ${e.to || "chưa xác định"} · ${e.star}${e.self ? " · tự hóa" : ""}`;

/** Tính các cạnh để vẽ; bảng liệt kê vẫn hiển thị cả cạnh thiếu vị trí. */
export function phiView(result, options) {
  const graph = buildPhiHoa(result, options.table);
  const chase = options.kind === "truy-loc" || options.kind === "truy-ky";
  const selected = options.source === "all" ? [...(chase ? ["Năm sinh"] : []), ...graph.palaces.map((p) => p.cung)] : options.source === "none" ? [] : [options.source];
  if (chase) {
    const type = options.kind === "truy-loc" ? "Lộc" : "Kỵ";
    const base = ["Năm sinh", ...graph.palaces.map(p => p.cung)].map(p => traceChase(graph, p, type));
    const full = type === "Lộc" ? joinLocTraces(base) : base;
    const traces = selected.map(p => full.find(t => t.start === p)).filter(Boolean);
    const groups = chaseGroups(graph, type);
    // Chỉ vẽ đường thuộc dòng đang theo và nguồn kích hoạt, không tự cộng
    // mọi nhóm truy vào đồ thị khiến người dùng tưởng chúng thuộc dòng này.
    const all = traces.flatMap((t) => t.steps.flatMap((e) => [e, ...(e.supporters || [])]));
    const seen = new Set();
    const edges = all.filter((e) => {
      if (!e.to || e.from === "Năm sinh") return false;
      const k = `${e.from}|${e.to}|${e.hoa}|${e.star}`;
      if (seen.has(k)) return false;
      seen.add(k); return true;
    });
    return { graph, edges, traces, groups, type };
  }
  const direction = options.direction || "out";
  const edges = graph.edges.filter((e) => {
    const relevant = options.source === "all" || (options.source !== "none" &&
      ((direction !== "in" && e.from === options.source) || (direction !== "out" && e.to === options.source)));
    return relevant && (options.kind === "all" || e.hoa === options.kind);
  });
  return { graph, edges, traces: [], groups: [], type: null };
}

export function renderPhiHoa(result, options) {
  const view = phiView(result, options);
  const { graph, edges, traces, groups, type } = view;
  const types = [["all", "Đủ bốn Hóa"], ...HOA_TYPES.map((x) => [x, `Hóa ${x}`]), ["truy-loc", "Truy Lộc · Lộc chuyển Kỵ"], ["truy-ky", "Truy Kỵ · Kỵ chuyển Kỵ"]];
  const groupText = (e) => e.from === "Năm sinh" ? `Năm sinh (${e.can}, ${e.star})` : `${e.from} (${e.can}, ${e.star})`;
  const rows = type ? traces.map((trace) => `<li class="phi-trace"><b>Điểm khởi: ${esc(trace.start)}</b>
    ${trace.steps.length ? `<ol class="phi-trace-steps">${trace.steps.map((e, i) =>
      `<li><span class="phi-step phi-${esc(e.hoa)}">${esc(e.stage)}: ${esc(desc(e))}</span>
      ${e.activation?.length ? `<div class="phi-trace-reason">Căn cứ tại điểm nhận: ${esc(e.activation.join("; "))}</div>` : ""}
      ${e.joinedTo ? `<div class="phi-trace-reason">Nhập dòng Lộc từ ${esc(e.joinedTo)} tại cùng sao và cung nhận, rồi theo đường chuyển Kỵ đã có.</div>` : ""}
      ${trace.type === "Lộc" ? (() => { const q = quyenOnLoc(graph, trace)[i].sources; return `<div class="phi-trace-reason">Khảo sát Truy Quyền đồng sao: ${q.length ? esc(q.map(groupText).join("; ")) : "không có nguồn"}. Chỉ đối chiếu điểm này, không tự kích hoạt bước mới.</div>`; })() : ""}
      ${e.supporters?.length ? `<div class="phi-trace-reason">Nguồn tại điểm nhận: ${esc(e.supporters.map(groupText).join("; "))}</div>` : ""}</li>`).join("")}</ol>` : ""}
    <div class="phi-stop"><b>Điểm dừng:</b> ${trace.ambiguousJoin ? "Chưa xác định: có nhiều đường hợp khác nhau." : esc(trace.reason)}</div></li>`).join("")
    : edges.map((e) => {
      const relation = options.source === "all" ? "" : e.self && e.from === options.source ? "Tự hóa" : e.from === options.source ? "Đi ra" : "Đi vào";
      return `<li><b class="phi-${esc(e.hoa)}">${esc(e.hoa)}</b>${relation ? ` <span class="phi-direction-tag">${esc(relation)}</span>` : ""} ${esc(desc(e))}</li>`;
    }).join("");
  const matches = type ? `<details><summary>Các nhóm cùng Truy ${esc(type)} trên toàn lá số (${groups.length})</summary><p>Các nhóm này để tra cứu, không tự động là một phần của dòng đang chọn.</p>
    ${groups.length ? `<ul>${groups.map((g) => `<li>${esc(g[0].to)}${type === "Lộc" ? ` · ${esc(g[0].star)}` : ""}: ${esc(g.map(groupText).join("; "))}</li>`).join("")}</ul>` : "<p>Không có nhóm thỏa điều kiện.</p>"}</details>` : "";
  const table = Object.entries(PHI_TABLES[options.table] || PHI_TABLES.current).map(([can, stars]) => `<tr><th>${esc(can)}</th>${stars.map((s) => `<td>${esc(s)}</td>`).join("")}</tr>`).join("");
  const meetings = sameStarMeetings(graph);
  const totals = overview(graph);
  const pv = phuongVien(graph, traceChase);
  const axes = palaceAxes(graph);
  const the = options.the || "Mệnh", dung = options.dung || "";
  const links = theDungLinks(graph, the, dung);
  const paths = theDungPaths(graph, the, dung, traceChase);
  const scheme = options.scheme === "2" ? "2" : "1";
  const symbolIndex = Number.isInteger(Number(options.symbol)) && Number(options.symbol) >= 0 && Number(options.symbol) < SYMBOLS.length ? Number(options.symbol) : 0;
  const symbol = SYMBOLS[symbolIndex];
  const allFlows = ["Lộc", "Kỵ"].flatMap(t => pv.types[t].sources.map(s => s.trace));
  const pathText = t => t.steps.length ? t.steps.map(e => `${e.from} → ${e.to || "?"} (${e.hoa} · ${e.star})`).join(" → ") : "Thiếu vị trí";
  const palaceOptions = (value) => `<option value="">Chọn cung</option>${graph.palaces.map(p => `<option value="${esc(p.cung)}" ${value === p.cung ? "selected" : ""}>${esc(p.cung)}</option>`).join("")}`;
  const study = `<details data-study="overview"><summary>Phương viên · tổng quan Lộc–Kỵ</summary>
    <p>Thống kê trực tiếp 12 cung theo bảng đang chọn, gồm tự hóa; niên hóa được ghi riêng. Đây là bảng hỗ trợ, chưa phải toàn bộ phương pháp Phương viên.</p>
    <div class="phi-table-wrap"><table><thead><tr><th>Cung</th><th>Lộc nhập</th><th>Kỵ nhập</th><th>Niên</th></tr></thead><tbody>${totals.map(x => `<tr><th>${esc(x.palace)}</th><td>${esc(x.loc.map(e => e.from).join(", ") || "—")}</td><td>${esc(x.ky.map(e => e.from).join(", ") || "—")}</td><td>${esc(x.natal.map(e => e.hoa + " · " + e.star).join(", ") || "—")}</td></tr>`).join("")}</tbody></table></div>
    <p>Trục đối cung: ${esc(axes.map(a => a.join(" – ")).join("; ") || "chưa xác định")}. ${docRef(9)} ${docRef(149)}</p>
    <details data-study="allocation"><summary>Phân bổ Phương viên · thử nghiệm</summary><p>Hợp Lộc đồng sao vào đường đang chuyển; Kỵ đã là cạnh chuyển không tính lại làm nguồn, tự Kỵ tại điểm dừng vẫn được tính. Đã khớp ví dụ Bruce Lee tr. 149–150, nhưng chưa khớp ví dụ JFK tr. 151–152; kết quả vẫn cần kiểm tra với giáo trình. Vòng lặp, thiếu dữ liệu hoặc nhiều đường hợp khác nhau để riêng.</p>
    <div class="phi-table-wrap"><table><thead><tr><th>Cung dừng</th><th>Nguồn Lộc</th><th>Nguồn Kỵ</th></tr></thead><tbody>${pv.rows.map(r=>`<tr><th>${esc(r.palace)}</th><td>${r.loc.length} · ${esc(r.loc.map(x=>x.trace.start).join(", ") || "—")}</td><td>${r.ky.length} · ${esc(r.ky.map(x=>x.trace.start).join(", ") || "—")}</td></tr>`).join("")}</tbody></table></div>
    ${["Lộc","Kỵ"].map(t => `<p>${esc(t)}: ${pv.types[t].allocated.length} nguồn đã phân bổ; ${pv.types[t].unresolved.length} chưa xác định${t === "Kỵ" ? `; ${pv.types[t].excluded.length} cạnh dùng làm chuyển không đếm lại` : ""}. ${pv.types[t].unresolved.length ? `Chưa xác định: ${esc(pv.types[t].unresolved.map(x=>x.trace.start + " (" + (x.ambiguous ? "thuộc dòng lặp/thiếu dữ liệu" : x.trace.ambiguousJoin ? "nhiều đường hợp khác nhau" : x.trace.reason) + ")").join("; "))}.` : ""}</p>`).join("")}</details>
    <details data-study="allflows"><summary>Hai dòng chuyển Kỵ trên toàn lá số</summary><p>Liệt kê từng điểm khởi năm sinh và 12 cung, gồm điểm dừng; đường chuyển Kỵ không tự tính là một Hóa mới.</p><ul>${allFlows.map(t => `<li><b>${esc(t.start)} · ${esc(t.type)}:</b> ${esc(pathText(t))}${t.steps[0]?.joinedTo ? ` (nhập dòng ${esc(t.steps[0].joinedTo)} cùng sao)` : ""}. Dừng: ${t.ambiguousJoin ? "Chưa xác định vì có nhiều đường hợp." : esc(t.reason)}.</li>`).join("")}</ul></details></details>
    <details data-study="the-dung"><summary>Khảo sát Thể – Dụng</summary><p>Chọn hai cung theo câu hỏi; không mặc định cung nào luôn là Thể hoặc Dụng. Ứng dụng xét trực tiếp, chuyển Kỵ từ từng cung, điểm gặp và Dụng Kỵ xung Thể. Các cung được chọn có quyền khởi chuyển. Bên dưới đếm nguồn có căn cứ trên hai dấu vết đang chọn, không phải tổng của mọi cách xuyến liên.</p>
    <div class="phi-controls"><label>Thể<select id="phi-the">${palaceOptions(the)}</select></label><label>Dụng<select id="phi-dung">${palaceOptions(dung)}</select></label></div>
    <ul>${links.map(e => `<li>${esc(e.hoa)} trực tiếp: ${esc(desc(e))}</li>`).join("") || "<li>Không có cạnh trực tiếp hoặc chưa chọn đủ hai cung.</li>"}</ul>
    ${paths.map(p => { const counts = countPathSources(p); return `<div class="phi-trace"><b>${esc(p.type)} · dấu vết đôi một</b><p>Thể: ${esc(pathText(p.theTrace))}. Dừng: ${esc(p.theTrace.reason)}.</p><p>Dụng: ${esc(pathText(p.dungTrace))}. Dừng: ${esc(p.dungTrace.reason)}.</p><p>${p.dungToThe ? "Dụng tới Thể. " : ""}${p.theToDung ? "Thể tới Dụng. " : ""}${p.shared.length ? `Cùng đến: ${esc(p.shared.join(", "))}. ` : ""}${p.oppositeThe ? `Dụng Kỵ tới ${esc(p.oppositeThe)}, đối cung của Thể (xung Thể).` : ""}${!p.dungToThe && !p.theToDung && !p.shared.length && !p.oppositeThe ? "Chưa thấy gặp theo các dấu vết này." : ""}</p><p>Nguồn trên hai dấu vết: ${counts.sources.length} (${esc(counts.sources.map(e => e.from + " → " + e.to).join("; ") || "không có")}). Không tính tự hóa hay cạnh Kỵ đã là chuyển. ${counts.incomplete ? "Có dòng lặp hoặc thiếu dữ liệu: tổng chưa đầy đủ." : ""}</p></div>`; }).join("")}
    <p class="phi-source-note">Theo giáo trình tr. 20–33; cần kiểm tra các trường hợp lưỡng đầu kiến Kỵ, tự hóa và đếm trùng trước khi kết luận. ${docRef(20)}</p></details>
    <details data-study="meetings"><summary>Lộc–Kỵ gặp cùng tinh diệu (${meetings.length})</summary><p>Liệt kê niên hóa và phi hóa cùng sao, cùng cung để đối chiếu. Chưa tự kết luận song Lộc/song Kỵ: cần xét ngã–tha và hoàn cảnh.</p>
    <div class="phi-controls"><label>Cách phân ngã – tha<select id="phi-scheme"><option value="1" ${scheme === "1" ? "selected" : ""}>Cách 1 · Huynh đệ ngã, Phúc tha</option><option value="2" ${scheme === "2" ? "selected" : ""}>Cách 2 · Huynh đệ tha, Phúc ngã</option></select></label></div>
    <ul>${meetings.map(g => `<li>${esc(g[0].to)} (${esc(palaceSide(g[0].to,scheme))}) · ${esc(g[0].star)}: ${esc(g.map(e => `${e.hoa} từ ${e.from} [${palaceSide(e.from,scheme)}]`).join("; "))}${meetingExamples(g).length ? ` · Trùng cấu trúc cung của ví dụ ${esc(meetingExamples(g).join(", "))} mục 16 (cần xét ngã–tha)` : ""}</li>`).join("") || "<li>Không có cặp xác định.</li>"}</ul><p class="phi-source-note">Phân loại theo giáo trình tr. 64–68. Niên hóa không gán ngã/tha; không suy đoán song Lộc/song Kỵ chỉ từ nhãn. ${docRef(63)}</p></details>
    <details data-study="dictionary"><summary>Tra cứu tượng ý</summary><p>Từ khóa tóm tắt theo phụ lục, không phải kết luận; với tinh diệu xem trang được chỉ dẫn để đối chiếu các tổ hợp.</p><div class="phi-controls"><label>Chọn cung, Hóa hoặc sao<select id="phi-symbol">${SYMBOLS.map(([kind,name],i) => `<option value="${i}" ${i === symbolIndex ? "selected" : ""}>${esc(kind)} · ${esc(name)}</option>`).join("")}</select></label></div><p><b>${esc(symbol[0])} ${esc(symbol[1])}:</b> ${esc(symbol[2])} <small>Giáo trình tr. ${esc(symbol[3])}.</small> ${docRef(symbol[3])}</p></details>`;
  return `<div class="card phi-panel">
    <div class="card-head"><h2>Phi hóa Bắc phái</h2><button type="button" class="btn small-btn" data-phi-close>Ẩn</button></div>
    <p class="hint">Chạm một cung trên lá số để xem phi hóa của cung đó. Mũi tên chỉ chiều đi; vòng cong tại cung là tự hóa. Chọn từng loại Hóa để nhìn rõ hơn. Đường tam hợp/xung chiếu tạm ẩn trong chế độ này.</p>
    <div class="phi-controls"><label>Bảng Tứ hóa <select id="phi-table"><option value="current" ${options.table !== "luong" ? "selected" : ""}>Bảng cũ của app</option><option value="luong" ${options.table === "luong" ? "selected" : ""}>Giáo trình · trang 13</option></select></label><label>Cung đang xem <select id="phi-source"><option value="none" ${options.source === "none" ? "selected" : ""}>Chọn một cung trên lá số</option><option value="all" ${options.source === "all" ? "selected" : ""}>Tất cả${type ? " (năm sinh và 12 cung)" : " 12 cung"}</option>${type ? `<option value="Năm sinh" ${options.source === "Năm sinh" ? "selected" : ""}>Năm sinh</option>` : ""}${graph.palaces.map((p) => `<option value="${esc(p.cung)}" ${options.source === p.cung ? "selected" : ""}>${esc(p.cung)} (${esc(p.can_chi)})</option>`).join("")}</select></label>
    <label>Dòng hiển thị <select id="phi-kind">${types.map(([value, label]) => `<option value="${esc(value)}" ${options.kind === value ? "selected" : ""}>${esc(label)}</option>`).join("")}</select></label>
    ${!type ? `<label>Chiều phi hóa <select id="phi-direction" ${options.source === "all" || options.source === "none" ? "disabled" : ""}><option value="out" ${(options.direction || "out") === "out" ? "selected" : ""}>Từ cung này đi ra</option><option value="in" ${options.direction === "in" ? "selected" : ""}>Từ cung khác đi vào</option><option value="both" ${options.direction === "both" ? "selected" : ""}>Cả hai chiều</option></select></label>` : ""}</div>
    <p class="phi-focus">${options.source === "none" ? "Hãy chạm một cung để xem đường phi hóa." : options.source === "all" ? "Đang xem toàn bộ: các đường có thể chồng nhau." : type ? `Đang theo dòng từ ${esc(options.source)}.` : `Đang xem ${esc(options.source)} · ${options.direction === "in" ? "đường đi vào" : options.direction === "both" ? "cả hai chiều" : "đường đi ra"}. Đường liền: đi ra; nét đứt: đi vào; tự hóa chỉ tính một lần.`}</p>
    <div class="phi-legend"><span class="phi-Lộc">● Lộc</span><span class="phi-Quyền">● Quyền</span><span class="phi-Khoa">● Khoa</span><span class="phi-Kỵ">● Kỵ</span></div>
    ${type ? `<p class="phi-source-note">Quy tắc chuyển và dừng: <i>Giáo trình Phi Tinh Lương phái bản nội bộ</i>, mục ${type === "Lộc" ? "5" : "4"}. Bảng Tứ hóa hiện dùng: ${options.table === "luong" ? "giáo trình trang 13" : "bảng cũ của ứng dụng"}. ${docRef(type === "Lộc" ? 15 : 13)}</p>` : ""}
    ${graph.errors.length ? `<p class="phi-warning">${esc(graph.errors.join("; "))}. Đường thiếu vị trí không được vẽ.</p>` : ""}
    <details open><summary>${type ? `Dòng ${esc(type)} chuyển Kỵ (${traces.length} điểm khởi)` : `Các đường phi hóa (${edges.length})`}</summary><ol class="phi-list">${rows || (options.source === "none" ? "<li>Chạm một cung để xem.</li>" : "<li>Không có đường phù hợp.</li>")}</ol></details>
    ${matches}
    ${study}
    <details><summary>Cách tính và bảng tra</summary><p>Phi hóa dùng Can của cung phát, không thay thế sao Hóa năm sinh trên bàn. Bảng cũ theo Tra cứu Tử Vi: Canh Khoa Thái Âm, Kỵ Thiên Đồng. Giáo trình trang 13: Canh Khoa Thiên Đồng, Kỵ Thái Âm; chín Can còn lại trùng bảng cũ. Lựa chọn chỉ ảnh hưởng phi hóa và niên hóa trong panel, không đổi sao năm sinh trên bàn.</p>
    <div class="phi-table-wrap"><table><thead><tr><th>Can</th><th>Lộc</th><th>Quyền</th><th>Khoa</th><th>Kỵ</th></tr></thead><tbody>${table}</tbody></table></div>
    <p>Minh họa chuyển Kỵ theo <i>Giáo trình Phi Tinh Lương phái bản nội bộ</i>, mục 4–5: bắt đầu từ cung khởi; Lộc chuyển Kỵ, hoặc Kỵ chuyển Kỵ. Niên Lộc/Kỵ và Mệnh Lộc/Kỵ được khởi chuyển; tự Lộc cũng được khởi chuyển. Niên hóa theo bảng phi hóa đang chọn hoặc cung khác cùng Truy cũng kích hoạt; vị trí niên hóa trong mục này có thể khác sao niên hóa hiện có trên bàn. Năm sinh không phải một cung nên không vẽ mũi tên đi từ năm sinh. Truy Lộc cần cùng sao, Truy Kỵ chỉ cần cùng cung. Các cung đã đi qua không tính lại làm nguồn truy. Dừng khi thiếu nguồn truy, tự Kỵ, thiếu sao hoặc gặp vòng lặp. Đây là mô hình tham khảo, không thay thế luận giải của các trường phái khác.</p></details>
  </div>`;
}
