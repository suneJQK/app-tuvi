import { test } from "node:test";
import assert from "node:assert/strict";
import { PHI_HOA_TABLE, buildPhiHoa, chaseGroups, traceChase } from "../web/js/phi-hoa.js";
import { phiView, renderPhiHoa } from "../web/js/phi-render.js";

const expected = {
  Giáp: ["Liêm trinh", "Phá quân", "Vũ khúc", "Thái Dương"],
  Ất: ["Thiên cơ", "Thiên lương", "Tử vi", "Thái âm"],
  Bính: ["Thiên đồng", "Thiên cơ", "Văn xương", "Liêm trinh"],
  Đinh: ["Thái âm", "Thiên đồng", "Thiên cơ", "Cự môn"],
  Mậu: ["Tham lang", "Thái âm", "Hữu bật", "Thiên cơ"],
  Kỷ: ["Vũ khúc", "Tham lang", "Thiên lương", "Văn Khúc"],
  Canh: ["Thái Dương", "Vũ khúc", "Thái âm", "Thiên đồng"],
  Tân: ["Cự môn", "Thái Dương", "Văn Khúc", "Văn xương"],
  Nhâm: ["Thiên lương", "Tử vi", "Tả phù", "Vũ khúc"],
  Quý: ["Phá quân", "Cự môn", "Thái âm", "Tham lang"],
};
const edge = (from, to, hoa, star = "Sao") => ({ from, to, hoa, star, can: "Giáp", self: from === to });
const graph = (edges, natal = []) => ({ edges, natal, palaces: [] });

test("bảng 10 can và thứ tự Lộc Quyền Khoa Kỵ", () => assert.deepEqual(PHI_HOA_TABLE, expected));

test("phi theo Can từng cung, sao tọa, tự hóa, sao thiếu hoặc trùng được báo", () => {
  const result = { summary: { can_chi_nam: "Giáp Tý" }, palaces: [
    { cung: "A", can_chi: "Giáp Tý", chinh_tinh: [{ ten: "LIÊM TRINH" }, { ten: "Vũ khúc" }], phu_tinh: [] },
    { cung: "B", can_chi: "Ất Sửu", chinh_tinh: [{ ten: "Phá quân" }, { ten: "Thái Dương" }], phu_tinh: [] },
  ] };
  const g = buildPhiHoa(result);
  assert.equal(g.edges.length, 8);
  assert.deepEqual(g.edges.filter(e => e.from === "A").map(e => [e.hoa, e.to, e.self]), [["Lộc", "A", true], ["Quyền", "B", false], ["Khoa", "A", true], ["Kỵ", "B", false]]);
  assert.equal(g.natal.find(e => e.hoa === "Lộc").to, "A");
  assert.ok(g.errors.some(e => e.includes("Thiên cơ")));
  result.palaces[1].phu_tinh.push({ten: "Liêm trinh"});
  const duplicate = buildPhiHoa(result);
  assert.equal(duplicate.edges[0].to, null);
  assert.ok(duplicate.errors.some(e => e.includes("nhiều cung")));
});

test("Truy Lộc cùng sao, Truy Kỵ cùng cung kể cả khác sao", () => {
  const g = graph([edge("A", "C", "Lộc", "S1"), edge("B", "C", "Lộc", "S2"),
    edge("D", "C", "Lộc", "S1"), edge("A", "C", "Kỵ", "S1"), edge("B", "C", "Kỵ", "S2")]);
  assert.deepEqual(chaseGroups(g, "Lộc")[0].map(e => e.from), ["A", "D"]);
  assert.deepEqual(chaseGroups(g, "Kỵ")[0].map(e => e.from), ["A", "B"]);
});

test("Mệnh và niên khởi chuyển, Truy Kỵ khác sao cho đi tiếp rồi tự Kỵ dừng", () => {
  const g = graph([edge("Mệnh", "B", "Kỵ", "S1"), edge("B", "C", "Kỵ", "S2"),
    edge("D", "C", "Kỵ", "S3"), edge("C", "E", "Kỵ", "S4"), edge("E", "E", "Kỵ", "S5")],
    [edge("Năm sinh", "B", "Kỵ", "S1")]);
  for (const start of ["Mệnh", "Năm sinh"]) {
    const t = traceChase(g, start, "Kỵ");
    assert.deepEqual(t.steps.map(e => e.to), ["B", "C", "E", "E"]);
    assert.deepEqual(t.steps[1].supporters.map(e => e.from), ["D"]);
    assert.match(t.reason, /Tự Hóa Kỵ/);
  }
  const self = traceChase(g, "E", "Kỵ");
  assert.match(self.reason, /Tự Hóa Kỵ/);
});

test("Lộc chuyển Kỵ cùng sao, tự Lộc, dừng khi thiếu truy hoặc vòng lặp", () => {
  const g = graph([edge("Mệnh", "B", "Lộc", "S1"), edge("B", "C", "Kỵ", "S2"),
    edge("D", "C", "Lộc", "S3"), edge("C", "Mệnh", "Kỵ", "S4")]);
  assert.deepEqual(traceChase(g, "Mệnh", "Lộc").steps.map(e => e.to), ["B", "C"]);
  g.edges.push(edge("F", "C", "Lộc", "S2"));
  const cycle = traceChase(g, "Mệnh", "Lộc");
  assert.deepEqual(cycle.steps.map(e => e.to), ["B", "C", "Mệnh"]);
  assert.match(cycle.reason, /vòng lặp/);
  const self = graph([edge("A", "A", "Lộc", "S"), edge("A", "B", "Kỵ", "Q")]);
  assert.deepEqual(traceChase(self, "A", "Lộc").steps.map(e => e.to), ["A", "B"]);
  assert.match(traceChase(graph([]), "A", "Kỵ").reason, /Thiếu/);
});

test("bộ lọc, chi tiết và escape nội dung", () => {
  const r = { summary: {can_chi_nam: "Giáp Tý"}, palaces: [{cung:'<A>', can_chi:'Giáp Tý', chinh_tinh: expected.Giáp.map(ten => ({ten}))}] };
  assert.equal(phiView(r, { source: "all", kind: "all" }).edges.length, 4);
  assert.equal(phiView(r, { source: "<A>", kind: "Khoa" }).edges.length, 1);
  assert.equal(phiView(r, { source: "all", kind: "truy-loc" }).traces.length, 2);
  const html = renderPhiHoa(r, {source: "all", kind: "all"});
  assert.ok(html.includes("&lt;A&gt;")); assert.ok(!html.includes("<A>"));
});


test("Lộc chuyển tới cung tự Kỵ dừng tại tự Kỵ không cần nguồn Truy", () => {
  const g = graph([edge("Mệnh", "B", "Lộc", "S"), edge("B", "C", "Kỵ", "T"), edge("C", "C", "Kỵ", "U")]);
  const t = traceChase(g, "Mệnh", "Lộc");
  assert.deepEqual(t.steps.map(e => e.to), ["B", "C", "C"]);
  assert.match(t.reason, /Tự Hóa Kỵ/);
});


test("lọc đường đi ra, đi vào, cả hai; tự hóa chỉ tính một lần", () => {
  const r = { summary: {can_chi_nam:"Giáp Tý"}, palaces: [
    {cung:"A", can_chi:"Giáp Tý", chinh_tinh:[{ten:"Liêm trinh"}, {ten:"Thiên cơ"}]},
    {cung:"B", can_chi:"Ất Sửu", chinh_tinh:[{ten:"Phá quân"}, {ten:"Vũ khúc"}, {ten:"Thái Dương"}]},
  ]};
  const get = direction => phiView(r, {source:"A",kind:"all",direction}).edges;
  assert.equal(get("out").length, 4);
  assert.deepEqual(get("in").map(e => [e.from,e.to]), [["A","A"],["B","A"]]);
  assert.equal(get("both").length, 5);
  assert.equal(get("both").filter(e => e.self).length, 1);
  assert.equal(phiView(r, {source:"none",kind:"all",direction:"both"}).edges.length, 0);
  assert.equal(phiView(r, {source:"A",kind:"Lộc",direction:"in"}).edges.length, 2);
});

test("Lộc chuyển Kỵ: nêu đúng căn cứ niên, mệnh, tự Lộc và Truy Lộc", () => {
  const g = graph([
    edge("Mệnh", "B", "Lộc", "X"), edge("A", "B", "Lộc", "X"),
    edge("D", "B", "Lộc", "X"), edge("B", "C", "Kỵ", "Y"),
    edge("E", "C", "Lộc", "Y"), edge("F", "C", "Lộc", "Z"),
    edge("C", "G", "Kỵ", "W"), edge("Tự", "Tự", "Lộc", "Q"),
    edge("Tự", "G", "Kỵ", "W")
  ], [edge("Năm sinh", "B", "Lộc", "X")]);
  const m = traceChase(g, "Mệnh", "Lộc");
  assert.deepEqual(m.steps.map(e => e.to), ["B", "C", "G"]);
  assert.ok(m.steps[0].activation.includes("Mệnh phi Hóa Lộc"));
  assert.ok(m.steps[0].activation.includes("Hóa Lộc năm sinh tại điểm nhận"));
  assert.deepEqual(m.steps[1].supporters.map(e => e.from), ["E"], "không chấp nhận khác sao");
  assert.ok(m.steps[1].activation.includes("Truy Lộc cùng sao"));
  assert.match(m.reason, /Không có nguồn Truy Lộc/);
  assert.ok(traceChase(g, "Năm sinh", "Lộc").steps[0].activation.includes("Hóa Lộc năm sinh"));
  assert.ok(traceChase(g, "Tự", "Lộc").steps[0].activation.includes("Tự Hóa Lộc"));
  assert.ok(traceChase(g, "A", "Lộc").steps[0].activation.includes("Truy Lộc cùng sao"));
});

test("chỉ vẽ dòng được chọn và nguồn kích hoạt, không vẽ nhóm truy không liên quan", () => {
  const r = { summary:{can_chi_nam:"Giáp Tý"}, palaces:[
    {cung:"Mệnh",can_chi:"Giáp Tý",chinh_tinh:[]},
    {cung:"A",can_chi:"Ất Sửu",chinh_tinh:[{ten:"Liêm trinh"}]},
    {cung:"B",can_chi:"Ất Mão",chinh_tinh:[{ten:"Thiên cơ"}]},
    {cung:"C",can_chi:"Bính Dần",chinh_tinh:[{ten:"Thái âm"}]},
  ]};
  const view = phiView(r, {source:"Mệnh", kind:"truy-loc"});
  assert.ok(view.groups.some(g => g.some(e => e.from === "A") && g.some(e => e.from === "B")));
  assert.ok(!view.edges.some(e => e.from === "A" && e.hoa === "Lộc"), "nhóm truy riêng không nằm trong dòng Mệnh");
  assert.match(renderPhiHoa(r, {source:"Mệnh",kind:"truy-loc"}), /Căn cứ tại điểm nhận: Mệnh phi Hóa Lộc/);
});


test("vẫn liệt kê Truy Lộc tại cung tự Kỵ nhưng không chuyển tiếp", () => {
  const g = graph([edge("Mệnh", "B", "Lộc", "X"), edge("B", "C", "Kỵ", "Y"),
    edge("D", "C", "Lộc", "Y"), edge("C", "C", "Kỵ", "Z")]);
  const t = traceChase(g, "Mệnh", "Lộc");
  assert.deepEqual(t.steps.map(e => e.to), ["B", "C", "C"]);
  assert.deepEqual(t.steps[1].supporters.map(e => e.from), ["D"]);
  assert.match(t.reason, /Tự Hóa Kỵ/);
});

test("bảng giáo trình trang 13 chỉ đổi Canh; đổi bảng ảnh hưởng cạnh và niên hóa, không đổi dữ liệu gốc", async () => {
  const { LUONG_TABLE } = await import('../web/js/phi-hoa.js');
  for (const can of Object.keys(expected)) {
    assert.deepEqual(LUONG_TABLE[can], can === 'Canh' ? ['Thái Dương','Vũ khúc','Thiên đồng','Thái âm'] : expected[can]);
  }
  const r = {summary:{can_chi_nam:'Canh Ngọ'},palaces:[
    {cung:'A',can_chi:'Canh Tý',chinh_tinh:[{ten:'Thiên đồng'}]},
    {cung:'B',can_chi:'Giáp Ngọ',chinh_tinh:[{ten:'Thái âm'}]}
  ]};
  const old = buildPhiHoa(r), newer = buildPhiHoa(r, 'luong');
  assert.equal(old.edges.find(e=>e.from==='A' && e.hoa==='Kỵ').to, 'A');
  assert.equal(newer.edges.find(e=>e.from==='A' && e.hoa==='Kỵ').to, 'B');
  assert.equal(newer.natal.find(e=>e.hoa==='Kỵ').to, 'B');
  assert.equal(r.palaces[0].chinh_tinh[0].ten, 'Thiên đồng');
  assert.match(renderPhiHoa(r,{source:'A',kind:'all',table:'luong'}), /Giáo trình · trang 13/);
});

test("công cụ khảo sát phân biệt đồng cung và đồng sao, niên, tự hóa và Quyền theo Lộc", async () => {
  const { overview, palaceAxes, sameStarMeetings, quyenOnLoc, theDungLinks } = await import('../web/js/phi-study.js');
  const edges = [edge('A','B','Lộc','X'),edge('C','B','Kỵ','X'),edge('B','B','Kỵ','Y'),
    edge('D','B','Quyền','X'),edge('E','B','Quyền','Y')];
  const g = {edges,natal:[edge('Năm sinh','B','Lộc','X')],palaces:[{cung:'A',can_chi:'Giáp Tý'},{cung:'B',can_chi:'Giáp Ngọ'}]};
  assert.deepEqual(palaceAxes(g),[['A','B']]);
  const o = overview(g).find(x=>x.palace==='B');
  assert.equal(o.loc.length,1); assert.equal(o.ky.length,2); assert.equal(o.natal.length,1);
  const meetings = sameStarMeetings(g);
  assert.equal(meetings.length,1); assert.equal(meetings[0].length,3);
  assert.deepEqual(quyenOnLoc(g,{steps:[edges[0]]})[0].sources.map(e=>e.from),['D']);
  assert.deepEqual(theDungLinks(g,'A','B').map(e=>e.hoa),['Lộc']);
  assert.deepEqual(theDungLinks(g,'A','missing'),[]);
});

test('Thể Dụng có quyền khởi chuyển, xét đường đi và Kỵ xung Thể', async () => {
  const {theDungPaths} = await import('../web/js/phi-study.js');
  const g = {palaces:[{cung:'Thể',can_chi:'Giáp Tý'}, {cung:'Đối',can_chi:'Ất Ngọ'},
    {cung:'Dụng',can_chi:'Bính Dần'}, {cung:'B',can_chi:'Đinh Thân'}], natal:[], edges:[
      edge('Dụng','B','Kỵ','X'), edge('B','Đối','Kỵ','Y'), edge('Thể','B','Kỵ','Z'),
      edge('Thể','Dụng','Lộc','A'), edge('Dụng','B','Lộc','B')
    ]};
  assert.equal(traceChase(g,'Thể','Lộc').steps.length,1, 'cung thường chưa được tự khởi');
  const path = theDungPaths(g,'Thể','Dụng',traceChase);
  const loc = path.find(x => x.type === 'Lộc'), ky = path.find(x => x.type === 'Kỵ');
  assert.ok(loc.theToDung);
  assert.ok(ky.shared.includes('B'));
  assert.equal(ky.oppositeThe,'Đối');
  assert.ok(ky.dungTrace.steps[0].activation.includes('Cung được chọn làm Thể/Dụng'));
  assert.deepEqual(theDungPaths(g,'Thể','Thể',traceChase),[]);
});

test('hai cách ngã tha và danh mục tượng ý', async () => {
  const {palaceSide, SYMBOLS} = await import('../web/js/phi-study.js');
  assert.equal(palaceSide('Huynh đệ','1'),'ngã');
  assert.equal(palaceSide('Huynh đệ','2'),'tha');
  assert.equal(palaceSide('Phúc đức','1'),'tha');
  assert.equal(palaceSide('Phúc đức','2'),'ngã');
  assert.equal(palaceSide('Năm sinh','2'),'niên hóa');
  assert.equal(SYMBOLS.filter(s => s[0] === 'Cung').length,12);
  assert.equal(SYMBOLS.filter(s => s[0] === 'Hóa').length,4);
  assert.equal(SYMBOLS.filter(s => s[0] === 'Sao').length,18);
});

test('phân bổ thử nghiệm bảo toàn nguồn Lộc, không cộng Kỵ chuyển lần hai', async () => {
  const {phuongVien} = await import('../web/js/phi-study.js');
  const fake = (_g, start, type) => {
    const root = edge(start, start === 'A' ? 'B' : 'C',type, 'X');
    if (type === 'Kỵ' && start === 'A') return {start,type,steps:[root,{...edge('B','C','Kỵ','Y'),stage:'Chuyển Kỵ'}],reason:'Không có nguồn'};
    if (type === 'Kỵ' && start === 'B') return {start,type,steps:[edge('B','C','Kỵ','Y')],reason:'Không có nguồn'};
    return {start,type,steps:[root],reason:'Không có nguồn'};
  };
  const g = {palaces:['A','B','C'].map(cung=>({cung})),edges:[],natal:[]};
  const r = phuongVien(g,fake);
  assert.equal(r.types['Lộc'].allocated.length,4);
  assert.equal(r.types['Kỵ'].allocated.length,3);
  assert.deepEqual(r.types['Kỵ'].excluded.map(s=>s.trace.start),['B']);
  assert.equal(r.rows.find(x=>x.palace==='C').ky.length,3);
});

test('phân bổ vòng lặp và dữ liệu thiếu được đánh dấu chưa xác định, không mất nguồn', async () => {
  const {phuongVien} = await import('../web/js/phi-study.js');
  const fake = (_g,start,type) => {
    if (start === 'Năm sinh') return {start,type,steps:[],reason:'Thiếu vị trí sao'};
    const first = edge(start,start === 'A' ? 'B' : 'A',type,'X');
    return {start,type,steps:[first,{...edge(first.to,start,'Kỵ','Y'),stage:'Chuyển Kỵ'}],reason:'Gặp lại cung đã qua: dừng vòng lặp'};
  };
  const r = phuongVien({palaces:[{cung:'A'},{cung:'B'}],edges:[],natal:[]},fake);
  for (const type of ['Lộc','Kỵ']) {
    assert.equal(r.types[type].allocated.length,0);
    assert.equal(r.types[type].unresolved.length,3);
    assert.equal(r.types[type].excluded.length,0);
  }
});

test('đếm nguồn xuyến liên loại cạnh chuyển, tự hóa và nguồn trùng', async () => {
  const {countPathSources,meetingExamples} = await import('../web/js/phi-study.js');
  const a = edge('Điền trạch','Phúc đức','Kỵ','X'), b = edge('Phúc đức','Thiên di','Kỵ','Y');
  const result = countPathSources({type:'Kỵ',theTrace:{steps:[a,{...b,stage:'Chuyển Kỵ'}],reason:'Dừng'},
    dungTrace:{steps:[b],reason:'Dừng'}});
  assert.deepEqual(result.sources.map(e=>e.from),['Điền trạch']);
  const loc = edge('Mệnh','Điền trạch','Lộc','S'), ky = edge('Nô bộc','Điền trạch','Kỵ','S');
  assert.deepEqual(meetingExamples([loc,ky]),[2,8]);
});

test('Phương viên đối chiếu đồ hình Bruce Lee giáo trình trang 149–150', async () => {
  const {phuongVien} = await import('../web/js/phi-study.js');
  // Các can và tinh diệu dùng phi Lộc/Kỵ được chép từ hai hình trong giáo trình.
  const data = [
    ['Tân','Liêm trinh,Tham lang'], ['Nhâm','Cự môn,Văn xương'], ['Quý','Thiên tướng'],
    ['Giáp','Thiên đồng,Thiên lương,Văn Khúc'], ['Ất','Vũ khúc,Thất sát'], ['Bính','Thái Dương'],
    ['Đinh',''], ['Mậu','Thiên cơ'], ['Kỷ','Tử vi,Phá quân'], ['Mậu',''], ['Kỷ','Thiên phủ'], ['Canh','Thái âm'],
  ];
  const names = ['Tân Liêm Tham','Nhâm Cự Xương','Mệnh','Giáp Đồng Lương Khúc','Ất Vũ Sát','Bính Nhật',
    'Đinh','Mậu Cơ','Kỷ Tử Phá','Mậu','Kỷ Phủ','Canh Nguyệt'];
  const palaces = data.map(([can,stars],i) => ({cung:names[i],can_chi:`${can} Tý`,chinh_tinh:stars ? stars.split(',').map(ten=>({ten})) : []}));
  const g = buildPhiHoa({palaces,summary:{can_chi_nam:'Canh Thìn'}},'luong');
  const r = phuongVien(g, traceChase);
  const map = type => Object.fromEntries(r.rows.filter(x=>x[type].length).map(x=>[x.palace,x[type].length]));
  assert.deepEqual(map('loc'), {'Nhâm Cự Xương':6, 'Giáp Đồng Lương Khúc':3, 'Mậu Cơ':1, 'Canh Nguyệt':3});
  assert.deepEqual(map('ky'), {'Ất Vũ Sát':3, 'Bính Nhật':2, 'Mậu Cơ':2, 'Canh Nguyệt':3});
  assert.equal(r.types['Lộc'].allocated.length,13);
  assert.equal(r.types['Kỵ'].allocated.length,10);
  assert.equal(r.types['Lộc'].unresolved.length,0);
  const merged = r.types['Lộc'].allocated.find(x => x.trace.start === 'Giáp Đồng Lương Khúc');
  assert.ok(merged.trace.steps[0].joinedTo, 'Giáp Lộc nhập sao Liêm Trinh trên dòng đang chuyển');
  assert.equal(merged.terminal,'Nhâm Cự Xương');
  assert.ok(r.rows.find(x=>x.palace==='Canh Nguyệt').ky.some(x=>x.trace.start==='Canh Nguyệt'), 'tự Kỵ vẫn là một nguồn trong Phương viên');
});

test('hợp Lộc theo cùng sao, không tự chọn khi có hai đường tiếp khác nhau', async () => {
  const {joinLocTraces, phuongVien} = await import('../web/js/phi-study.js');
  const source = {start:'A',type:'Lộc',steps:[edge('A','B','Lộc','X')],reason:'Không có nguồn Truy Lộc cùng sao'};
  const path = (start, star, to) => ({start,type:'Lộc',steps:[edge(start,'Q','Lộc','P'),edge('Q','B','Kỵ',star),edge('B',to,'Kỵ','Z')],reason:'Dừng'});
  assert.equal(joinLocTraces([source,path('D','khác','C')])[0].steps.length,1);
  assert.equal(joinLocTraces([source,path('D','X','C')])[0].steps.at(-1).to,'C');
  const conflicts = joinLocTraces([source,path('D','X','C'),path('E','X','F')]);
  assert.equal(conflicts[0].ambiguousJoin,true);
  const traces = new Map(conflicts.map(t=>[t.start,t]));
  const r = phuongVien({palaces:[{cung:'A'},{cung:'D'},{cung:'E'}]}, (_g,start,type) =>
    type==='Lộc' && traces.has(start) ? traces.get(start) : {start,type,steps:[],reason:'Thiếu dữ liệu'});
  assert.ok(r.types['Lộc'].unresolved.some(s=>s.trace.start==='A'));
});

test('đối chiếu ví dụ JFK: giữ cảnh báo vì mô hình chưa khớp đồ hình', async () => {
  const {phuongVien} = await import('../web/js/phi-study.js');
  const data = [
    ['Ất','Cự môn'], ['Bính','Liêm trinh,Thiên tướng'], ['Đinh','Thiên lương'], ['Mậu','Thất sát'],
    ['Kỷ','Thiên đồng'], ['Canh','Vũ khúc'], ['Tân','Thái Dương'], ['Nhâm','Phá quân,Văn Khúc'],
    ['Quý','Thiên cơ'], ['Nhâm','Tử vi,Thiên phủ,Văn xương'], ['Quý','Thái âm'], ['Giáp','Tham lang'],
  ];
  const names=['Ất Cự','Bính Liêm Tướng','Đinh Lương','Mậu Sát','Mệnh','Canh Vũ','Tân Nhật',
    'Nhâm Phá Khúc','Quý Cơ','Nhâm Tử Phủ Xương','Quý Nguyệt','Giáp Tham'];
  const palaces = data.map(([can,stars],i)=>({cung:names[i],can_chi:`${can} Tý`,chinh_tinh:stars.split(',').map(ten=>({ten}))}));
  const result={palaces,summary:{can_chi_nam:'Đinh Tỵ'}};
  const r = phuongVien(buildPhiHoa(result,'luong'),traceChase);
  // Hình tr. 151–152 ghi 4 Kỵ tại Quý Nguyệt và 10 Lộc tại Nhâm Tử Phủ Xương.
  // Khi sửa đúng, thay kiểm tra khác biệt bằng kiểm tra bằng và bỏ cảnh báo trong UI.
  assert.notEqual(r.rows.find(x=>x.palace==='Quý Nguyệt').ky.length,4);
  assert.notEqual(r.rows.find(x=>x.palace==='Nhâm Tử Phủ Xương').loc.length,10);
  assert.match(renderPhiHoa(result,{source:'Mệnh',kind:'all',table:'luong'}),/chưa khớp ví dụ JFK/);
});
