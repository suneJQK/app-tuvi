// Các điều kiện được biên soạn thủ công từ Mệnh Lý Thiên Cơ – Tử Vi Nam Phái.
// Đây là bộ quy tắc chọn lọc, không đại diện toàn bộ cuốn sách 1.000 trang.
const BRANCHES = ['Tý','Sửu','Dần','Mão','Thìn','Tỵ','Ngọ','Mùi','Thân','Dậu','Tuất','Hợi'];
const GOOD = ['Lộc tồn','Hóa khoa','Hóa quyền','Hóa lộc','Tả phù','Hữu bật','Văn xương','Văn khúc','Thiên khôi','Thiên việt'];
const norm = value => String(value || '').normalize('NFC').trim().toLocaleLowerCase('vi-VN').replace(/kị/g, 'kỵ').replace(/tị/g, 'tỵ');

/** Chỉ kết luận khi có đủ 12 cung với địa chi duy nhất và danh sách sao. */
export function matchNamPhai(result) {
  const raw = result?.palaces;
  if (!Array.isArray(raw) || raw.length !== 12) return {items:[], sayings:[], error:'Thiếu 12 cung để đối chiếu.'};
  const byBranch = new Map(), positions = new Map();
  for (const p of raw) {
    const chi = BRANCHES.find(b => norm(b) === norm(p.dia_chi));
    if (!chi || byBranch.has(chi) || !Array.isArray(p.chinh_tinh) || !Array.isArray(p.phu_tinh))
      return {items:[], sayings:[], error:'Thiếu địa chi hoặc danh sách sao của các cung; chưa thể đối chiếu.'};
    byBranch.set(chi, p);
    for (const star of [...p.chinh_tinh, ...p.phu_tinh]) {
      const name = norm(star?.ten); if (!name) continue;
      if (!positions.has(name)) positions.set(name, new Set());
      positions.get(name).add(chi);
    }
  }
  const menhs = raw.filter(p => norm(p.cung) === 'mệnh');
  if (menhs.length !== 1) return {items:[], sayings:[], error:'Không xác định duy nhất cung Mệnh.'};
  const menh = menhs[0], branch = BRANCHES.find(b => norm(b) === norm(menh.dia_chi)), idx = BRANCHES.indexOf(branch);
  const house = d => byBranch.get(BRANCHES[(idx+d+12)%12]);
  const m = [menh], tamHop = [menh,house(4),house(8)], four = [...tamHop,house(6)];
  const at = (places, name) => {
    const where = positions.get(norm(name));
    // Không tự chọn khi cùng một sao bị an tại nhiều địa chi.
    if (!where || where.size !== 1) return null;
    return places.find(p => norm(p.dia_chi) === norm([...where][0])) || null;
  };
  const all = (places, names) => names.every(name => at(places, name));
  const any = (places, names) => names.filter(name => at(places, name));
  const year = String(result.summary?.can_chi_nam || '').trim().split(/\s+/)[0];
  const yes = (values, value) => values.some(v => norm(v) === norm(value));
  const primary = name => menh.chinh_tinh.length === 1 && norm(menh.chinh_tinh[0]?.ten) === norm(name);
  const good = any(four, GOOD);
  const items = [];
  const add = (id, name, pdfPage, condition, required, places, extra = {}) => {
    if (!condition) return;
    const evidence = required.map(({name, area}) => {
      const p = at(area, name);
      return p ? `${name} · ${p.cung} (${p.dia_chi})` : '';
    }).filter(Boolean);
    items.push({id, name, pdfPage, printedPage:pdfPage-10, evidence, ...extra});
  };
  const needs = (names, area) => names.map(name => ({name, area}));
  const plusGood = () => needs(good.slice(0,1), four);
  const standardNote = 'Chỉ xét điều kiện ghi bên dưới; chưa tự luận mức độ cát/hung hoặc toàn bộ yếu tố bổ sung trong sách.';

  add('song-loc','Song Lộc giao lưu',196, all(four,['Lộc tồn','Hóa lộc']), needs(['Lộc tồn','Hóa lộc'],four), four,
    {condition:'Lộc Tồn và Hóa Lộc ở Mệnh, Tài, Quan hoặc Di.', quote:'Song lộc trùng phùng, chung thân phú quý', quotePage:714, note:standardNote});
  add('tam-ky','Tam kỳ gia hội',731, all(four,['Hóa lộc','Hóa quyền','Hóa khoa']), needs(['Hóa lộc','Hóa quyền','Hóa khoa'],four), four,
    {condition:'Ba Hóa Lộc, Quyền, Khoa cùng ở tam phương tứ chính Mệnh.', quote:'Khoa Quyền Lộc củng, danh dự chiêu chương', quotePage:733, note:standardNote});
  const coNguyet = ['Thiên cơ','Thái âm','Thiên đồng','Thiên lương'];
  add('co-nguyet','Thiên Nguyệt Đồng Lương',152, all(tamHop,coNguyet), needs(coNguyet,tamHop), tamHop,
    {condition:'Bốn sao Cơ, Nguyệt, Đồng, Lương trong ba cung Mệnh–Tài–Quan.',
      quote:'Cơ, Nguyệt, Đồng, Lương tác lại nhân', note:'Sách còn bàn về Xương/Khúc và sát tinh; kết quả này chưa tự xét phá cách.'});
  add('co-luong','Thiên Lương gia hội',151, yes(['Thìn','Tuất'],branch) && all(m,['Thiên cơ','Thiên lương']) && good.length>0,
    [...needs(['Thiên cơ','Thiên lương'],m),...plusGood()],four,
    {condition:'Mệnh Thìn hoặc Tuất đồng cung Thiên Cơ, Thiên Lương và có ít nhất một cát tinh trong nhóm sách nêu tại tam phương tứ chính.',note:'Sách nói các sao gặp nhau nhưng không quy định rõ phạm vi; ở đây hiểu là tam phương tứ chính và cần đối chiếu thêm.'});
  add('tu-phu','Tử Vi đồng cung',105, yes(['Dần','Thân'],branch) && all(m,['Tử vi','Thiên phủ']) && good.length>0,
    [...needs(['Tử vi','Thiên phủ'],m),...plusGood()],four,
    {condition:'Mệnh tại Dần hoặc Thân có Tử Vi, Thiên Phủ đồng cung và ít nhất một cát tinh trong nhóm sách nêu tại tam phương tứ chính.', note:standardNote});
  add('cu-nhat','Cự Nhật đồng cung',194, branch==='Dần' && all(m,['Cự môn','Thái dương']) && good.length>0,
    [...needs(['Cự môn','Thái dương'],m),...plusGood()],four,
    {condition:'Mệnh Dần có Cự Môn, Thái Dương đồng cung và ít nhất một cát tinh trong nhóm sách nêu ở tam phương tứ chính.',
      quote:'Cự Nhật đồng cung, quan phong tam đại', note:'Chỉ xét trường hợp tại Dần; chưa xếp thượng cách và chưa xét sát tinh.'});
  add('nhat-ngo','Kim xán quang huy',194, branch==='Ngọ' && primary('Thái dương') && good.length>0,
    [...needs(['Thái dương'],m),...plusGood()],four,
    {condition:'Mệnh tại Ngọ, Thái Dương là chính tinh duy nhất và có ít nhất một cát tinh trong nhóm sách nêu ở tam phương tứ chính.',
      quote:'Thái Dương cư Ngọ, vị chi nhật lệ trung thiên', note:'Trích ngắn; chưa xét Không Kiếp và các điều kiện nâng/giảm của sách.'});
  add('duong-luong-xuong-loc','Dương Lương Xương Lộc',195, branch==='Mão' && norm(year)==='ất' && all(m,['Thái dương','Thiên lương','Văn xương','Lộc tồn']),
    needs(['Thái dương','Thiên lương','Văn xương','Lộc tồn'],m),m,
    {condition:'Năm Ất; Mệnh Mão đồng cung Thái Dương, Thiên Lương, Văn Xương, Lộc Tồn.',
      quote:'Thiên Lương Thái Dương Xương Lộc hội, lư truyền đệ nhất danh', quotePage:196, note:standardNote, extraEvidence:`Can năm sinh: ${year}`});
  add('nhat-nguyet-binh-minh','Nhật nguyệt bính minh',195,
    branch==='Sửu' && yes(['Tân','Ất'],year) && at([byBranch.get('Tỵ')],'Thái dương') && at([byBranch.get('Dậu')],'Thái âm'),
    [...needs(['Thái dương'],[byBranch.get('Tỵ')]),...needs(['Thái âm'],[byBranch.get('Dậu')])],four,
    {condition:'Mệnh Sửu, Thái Dương tại Tỵ, Thái Âm tại Dậu; năm sinh Tân hoặc Ất.',note:'Sách còn xét các năm khác và lục sát; bộ này chỉ kiểm tra nhánh Tân/Ất.',extraEvidence:`Can năm sinh: ${year}`});
  add('minh-chau','Minh châu xuất hải',195, branch==='Mùi' && at([byBranch.get('Mão')],'Thái dương') && at([byBranch.get('Hợi')],'Thái âm'),
    [...needs(['Thái dương'],[byBranch.get('Mão')]),...needs(['Thái âm'],[byBranch.get('Hợi')])],four,
    {condition:'Mệnh tại Mùi, Thái Dương tại Mão, Thái Âm tại Hợi.',note:standardNote});
  const adjacent1 = [house(-1)], adjacent2 = [house(1)];
  const sunMoon = (at(adjacent1,'Thái dương') && at(adjacent2,'Thái âm')) || (at(adjacent2,'Thái dương') && at(adjacent1,'Thái âm'));
  const opposite = [house(6)];
  const flank = (a,b) => (at(adjacent1,a) && at(adjacent2,b)) || (at(adjacent1,b) && at(adjacent2,a));
  add('phu-cung-van-tinh','Phù củng văn tinh',619,at(m,'Văn xương') && at(opposite,'Tả phù'),
    [...needs(['Văn xương'],m),...needs(['Tả phù'],opposite)],four,
    {condition:'Văn Xương thủ Mệnh, Tả Phù ở đối cung củng chiếu.',note:standardNote});
  add('duong-da-giap','Dương Đà giáp Mệnh',713,at(m,'Lộc tồn') && flank('Kình dương','Đà la'),
    [...needs(['Lộc tồn'],m),...needs(['Kình dương','Đà la'],[...adjacent1,...adjacent2])],four,
    {condition:'Lộc Tồn thủ Mệnh, Kình Dương và Đà La ở hai cung kề Mệnh, mỗi sao một bên.',note:standardNote});
  add('song-loc-giap','Song Lộc giáp Mệnh',713,flank('Lộc tồn','Hóa lộc'),
    needs(['Lộc tồn','Hóa lộc'],[...adjacent1,...adjacent2]),four,
    {condition:'Lộc Tồn và Hóa Lộc ở hai cung kề Mệnh, mỗi sao một bên.',note:standardNote});
  add('pha-am-dieu','Phá Quân ám diệu thủy trung tác chủng',585,
    yes(['Hợi','Tý','Sửu'],branch) && at(m,'Phá quân') && any(m,['Văn xương','Văn khúc']).length>0,
    [...needs(['Phá quân'],m),...needs(any(m,['Văn xương','Văn khúc']),m)],m,
    {condition:'Mệnh Hợi, Tý hoặc Sửu có Phá Quân đồng cung Văn Xương hoặc Văn Khúc.',note:'Sách ghi Xương hoặc Khúc nhưng đoạn sau nhấn mạnh Văn Khúc; cần đối chiếu và xét gia giảm.'});
  add('anh-tinh-nhap-mieu','Anh tinh nhập miếu',584,
    yes(['Tý','Ngọ'],branch) && at(m,'Phá quân') && any(four,['Lộc tồn','Hóa khoa','Hóa quyền','Hóa lộc','Tả phù','Hữu bật','Thiên khôi','Thiên việt']).length>0,
    [...needs(['Phá quân'],m),...needs(any(four,['Lộc tồn','Hóa khoa','Hóa quyền','Hóa lộc','Tả phù','Hữu bật','Thiên khôi','Thiên việt']).slice(0,1),four)],four,
    {condition:'Phá Quân thủ Mệnh tại Tý hoặc Ngọ; có ít nhất một sao thuộc nhóm Lộc Tồn, Khoa, Quyền, Lộc, Tả, Hữu, Khôi, Việt ở tam phương tứ chính.',note:'Sách không nói rõ phạm vi “gặp”; ở đây hiểu theo tam phương tứ chính. Chưa xét can năm hoặc sát tinh.'});

  // Các quy tắc sau chỉ đối chiếu nhánh điều kiện mô tả; không kết luận phá cách,
  // cát/hung hoặc điều kiện trong các dị bản chưa được xác minh.
  const loc = any(four,['Lộc tồn','Hóa lộc']);
  add('loc-ma-giao-tri','Lộc Mã giao trì',714,at(four,'Thiên mã') && loc.length>0,
    [...needs(['Thiên mã'],four),...needs(loc,four)],four,
    {condition:'Thiên Mã và Lộc Tồn hoặc Hóa Lộc ở tam phương tứ chính Mệnh.',note:standardNote});
  const lucHop = {Tý:'Sửu',Sửu:'Tý',Dần:'Hợi',Hợi:'Dần',Mão:'Tuất',Tuất:'Mão',Thìn:'Dậu',Dậu:'Thìn',Tỵ:'Thân',Thân:'Tỵ',Ngọ:'Mùi',Mùi:'Ngọ'};
  const hop = [byBranch.get(lucHop[branch])];
  const minhAm = (at(m,'Lộc tồn') && at(hop,'Hóa lộc')) || (at(m,'Hóa lộc') && at(hop,'Lộc tồn'));
  add('minh-loc-am-loc','Minh Lộc ám Lộc',715,minhAm,
    needs(['Lộc tồn','Hóa lộc'],[...m,...hop]),four,
    {condition:'Lộc Tồn hoặc Hóa Lộc ở Mệnh; sao Lộc còn lại ở địa chi lục hợp với Mệnh.',note:'Chỉ kiểm tra hai Lộc theo lục hợp; sách còn xét can năm, cung Điền Trạch và các điều kiện khác.'});
  const thans = raw.filter(p=>p.than_cu === true);
  const thanMenh = thans.length===1 ? [...new Set([menh,thans[0]])] : [];
  const locUyenUong = thans.length===1 && (all(m,['Lộc tồn','Hóa lộc']) ||
    (at(m,'Lộc tồn') && at(thans,'Hóa lộc')) || (at(m,'Hóa lộc') && at(thans,'Lộc tồn')));
  add('loc-hop-uyen-uong','Lộc hợp uyên ương',714,locUyenUong,
    needs(['Lộc tồn','Hóa lộc'],thanMenh),thanMenh,
    {condition:'Lộc Tồn và Hóa Lộc cùng ở Mệnh hoặc phân bố trong hai cung Mệnh và Thân; xác định duy nhất cung Thân.',note:standardNote});
  add('tai-loc-giap-ma','Tài Lộc giáp Mã',724,at(m,'Thiên mã') && flank('Vũ khúc','Hóa lộc'),
    [...needs(['Thiên mã'],m),...needs(['Vũ khúc','Hóa lộc'],[...adjacent1,...adjacent2])],four,
    {condition:'Thiên Mã thủ Mệnh; Vũ Khúc và Hóa Lộc ở hai cung kề Mệnh, mỗi sao một bên.',note:'Sách lưu ý giáp cách này miễn cưỡng; chưa xét điều kiện bổ sung và gia giảm.'});
  const giapTaiAm = flank('Thiên lương','Vũ khúc') || flank('Thiên lương','Hóa lộc');
  add('tai-am-giap-an','Tài ấm giáp ấn',485,at(m,'Thiên phủ') && giapTaiAm,
    [...needs(['Thiên phủ'],m),...needs(['Thiên lương'],[...adjacent1,...adjacent2]),...needs(any([...adjacent1,...adjacent2],['Vũ khúc','Hóa lộc']),[...adjacent1,...adjacent2])],four,
    {condition:'Thiên Phủ thủ Mệnh, Thiên Lương và Vũ Khúc hoặc Hóa Lộc kẹp ở hai bên Mệnh.',note:'Đối chiếu theo nội dung PDF 485 ghi Thiên Phủ; tên chương ghi Thiên Tướng, cần đối chiếu dị bản.'});
  add('tai-an-toa-ma','Tài ấn tọa Mã',234,yes(['Dần','Thân'],branch) && all(m,['Vũ khúc','Thiên tướng','Thiên mã']) && good.length>0,
    [...needs(['Vũ khúc','Thiên tướng','Thiên mã'],m),...plusGood()],four,
    {condition:'Mệnh Dần hoặc Thân đồng cung Vũ Khúc, Thiên Tướng, Thiên Mã; có ít nhất một cát tinh trong tam phương tứ chính.',note:'Sách yêu cầu gặp cát tinh nhưng không nêu rõ phạm vi; quy tắc dùng nhóm cát tinh được nêu trong các mục lân cận và tam phương tứ chính.'});
  add('tai-vi-tu-thu','Tài vi tù thù',234,all(m,['Liêm trinh','Vũ khúc']),needs(['Liêm trinh','Vũ khúc'],m),m,
    {condition:'Liêm Trinh và Vũ Khúc đồng cung Mệnh.',note:standardNote});
  add('tuong-tinh-dac-dia','Tương tinh đắc địa',233,yes(['Sửu','Thìn','Mùi','Tuất','Tý','Ngọ'],branch) && at(m,'Vũ khúc') && good.length>0,
    [...needs(['Vũ khúc'],m),...plusGood()],four,
    {condition:'Vũ Khúc thủ Mệnh tại Sửu, Thìn, Mùi, Tuất, Tý hoặc Ngọ; có ít nhất một cát tinh trong nhóm sách nêu ở tam phương tứ chính.',note:'Vị trí miếu/vượng lấy theo bảng Vũ Khúc ở PDF 233; chưa xét sát tinh.'});
  add('phu-bat-cung-chu','Phụ Bật củng chủ',103,at(m,'Tử vi') && all(opposite,['Tả phù','Hữu bật']),
    [...needs(['Tử vi'],m),...needs(['Tả phù','Hữu bật'],opposite)],four,
    {condition:'Tử Vi thủ Mệnh; Tả Phù và Hữu Bật cùng ở đối cung.',note:'Chỉ kiểm tra nhánh hai sao ở đối cung theo giải thích “củng”; chưa suy rộng ra tam hợp.'});
  add('tho-tinh-nhap-mieu','Thọ tinh nhập miếu',514,branch==='Ngọ' && at(m,'Thiên lương') && at(opposite,'Thái dương') && good.length>0,
    [...needs(['Thiên lương'],m),...needs(['Thái dương'],opposite),...plusGood()],four,
    {condition:'Thiên Lương thủ Mệnh Ngọ, Thái Dương đối cung; có ít nhất một cát tinh nhóm sách nêu ở tam phương tứ chính.',note:'Sách ghi các quan điểm bất đồng về can năm; không xếp mức độ cát/hung.'});
  const vanQuyMenh = yes(['Sửu','Mùi'],branch) && menh.than_cu===true && all(m,['Văn xương','Văn khúc']);
  const vanQuyDoi = yes(['Sửu','Mùi'],branch) && all(opposite,['Văn xương','Văn khúc']);
  const vanGood = any(four,GOOD.filter(x=>!yes(['Văn xương','Văn khúc'],x)));
  const vanArea = vanQuyMenh ? m : opposite;
  add('van-que-van-hoa','Văn Quế Văn Hóa',618,(vanQuyMenh || vanQuyDoi) && vanGood.length>0,
    [...needs(['Văn xương','Văn khúc'],vanArea),...needs(vanGood.slice(0,1),four)],four,
    {condition:vanQuyMenh ? 'Mệnh và Thân cùng Sửu hoặc Mùi, Văn Xương và Văn Khúc đồng cung; có thêm cát tinh ở tam phương tứ chính.' : 'Mệnh tại Sửu hoặc Mùi, Văn Xương và Văn Khúc cùng ở đối cung; có thêm cát tinh ở tam phương tứ chính.',note:'Chỉ kiểm tra các nhánh ghi tại PDF 618–619 và ít nhất một cát tinh khác; chưa xét sát tinh phá cách.'});
  const hoaTinhDong = branch==='Tuất' && norm(year)==='đinh' && at(m,'Thiên đồng');
  const hoaTinhCu = branch==='Thìn' && norm(year)==='tân' && at(m,'Cự môn');
  add('hoa-tinh-phan-quy','Hóa Tinh phản quý',271,hoaTinhDong || hoaTinhCu,
    needs([hoaTinhDong ? 'Thiên đồng':'Cự môn'],m),m,
    {condition:hoaTinhDong ? 'Thiên Đồng thủ Mệnh tại Tuất, can năm Đinh.' : 'Cự Môn thủ Mệnh tại Thìn, can năm Tân.',extraEvidence:`Can năm sinh: ${year}`,note:'Sách nêu thêm các sao Hóa, Lộc Tồn và điều kiện phá cách; kết quả này mới kiểm tra nhánh sao, cung và can năm.'});
  add('chung-thuy-trieu-dong','Chúng thủy triều đông',584,yes(['Mão','Dậu'],branch) && all(m,['Phá quân','Văn xương','Văn khúc']),
    needs(['Phá quân','Văn xương','Văn khúc'],m),m,
    {condition:'Phá Quân, Văn Xương và Văn Khúc cùng thủ Mệnh tại Mão hoặc Dậu.',note:'Sách nêu Dần–Mão và sau đó Mão–Dậu không thống nhất; chỉ đối chiếu câu ghi rõ đồng cung Mão–Dậu, chưa xét gia giảm.'});
  add('luong-trung-hoa-cai','Lưỡng trùng hoa cái',713,all(m,['Lộc tồn','Hóa lộc','Địa không','Địa kiếp']),
    needs(['Lộc tồn','Hóa lộc','Địa không','Địa kiếp'],m),m,
    {condition:'Lộc Tồn, Hóa Lộc, Địa Không và Địa Kiếp đồng cung Mệnh.',note:'Sách viết “Không và Kiếp”; ở đây đối chiếu hẹp Địa Không và Địa Kiếp, không đồng nhất Thiên Không hay Tuần/Triệt.'});

  // Các nhánh đối chiếu tiếp theo được chép từ mục cách cục có số trang ghi riêng.
  const tamChieu = [house(4),house(8)];
  add('giap-de-dang-dung','Giáp đệ đăng dung',753,at(m,'Hóa khoa') && at(tamChieu,'Hóa quyền'),
    [...needs(['Hóa khoa'],m),...needs(['Hóa quyền'],tamChieu)],four,
    {condition:'Hóa Khoa tại Mệnh, Hóa Quyền tại một trong hai cung tam hợp Mệnh.',note:'Đối chiếu hẹp hai cung tam hợp chiếu; chưa xét các diễn giải mở rộng.'});
  add('khoa-danh-hoi-loc','Khoa danh hội Lộc',754,at(m,'Hóa khoa') && at(tamChieu,'Hóa lộc'),
    [...needs(['Hóa khoa'],m),...needs(['Hóa lộc'],tamChieu)],four,
    {condition:'Hóa Khoa tại Mệnh, Hóa Lộc tại một trong hai cung tam hợp Mệnh.',note:'Đối chiếu hẹp hai cung tam hợp chiếu; chưa xét các diễn giải mở rộng.'});
  add('khoa-minh-loc-am','Khoa minh Lộc ám',754,at(m,'Hóa khoa') && at(hop,'Lộc tồn'),
    [...needs(['Hóa khoa'],m),...needs(['Lộc tồn'],hop)],four,
    {condition:'Hóa Khoa thủ Mệnh và Lộc Tồn ở cung có địa chi lục hợp với Mệnh.',note:'Sách có ví dụ can năm bị lỗi chữ; chỉ kiểm tra định nghĩa chung của mục.'});
  const threeHoa = ['Hóa khoa','Hóa quyền','Hóa lộc'];
  const hoaGiap = threeHoa.some(center => at(m,center) && flank(...threeHoa.filter(x=>x!==center)));
  add('khoa-quyen-loc-giap','Khoa Quyền Lộc giáp',734,hoaGiap,
    needs(threeHoa,[...m,...adjacent1,...adjacent2]),four,
    {condition:'Một trong ba Hóa Khoa, Quyền, Lộc tại Mệnh; hai Hóa còn lại ở hai cung kề Mệnh, mỗi sao một bên.',note:'Sách còn yêu cầu cát tinh miếu vượng và xét các năm sinh; kết quả này chỉ xác nhận cấu trúc ba Hóa.'});
  add('nguyet-sinh-thuong-hai','Nguyệt sinh thương hải',270,branch==='Tý' && all(m,['Thiên đồng','Thái âm']) && good.length>0,
    [...needs(['Thiên đồng','Thái âm'],m),...plusGood()],four,
    {condition:'Thiên Đồng và Thái Âm tại Mệnh Tý; có ít nhất một cát tinh trong nhóm sách nêu ở tam phương tứ chính.',note:'Chỉ xét nhánh cung Mệnh; chưa xét nhánh Điền Trạch hay điều kiện phá cách.'});
  const maTham = branch==='Ngọ' && yes(['Bính','Mậu'],year) && all(m,['Tham lang','Kình dương']);
  const maDong = branch==='Ngọ' && norm(result.summary?.can_chi_nam)==='bính tuất' && all(m,['Thiên đồng','Thái âm','Kình dương']) && good.length>0;
  add('ma-dau-doi-tien','Mã đầu đới tiễn',270,maTham || maDong,
    [...needs(maTham?['Tham lang','Kình dương']:['Thiên đồng','Thái âm','Kình dương'],m),...(maDong ? plusGood() : [])],four,
    {condition:maTham?'Tham Lang và Kình Dương đồng cung Mệnh Ngọ, can năm Bính hoặc Mậu.':'Thiên Đồng, Thái Âm và Kình Dương đồng cung Mệnh Ngọ, năm Bính Tuất; có ít nhất một cát tinh trong tam phương tứ chính.',extraEvidence:`Năm sinh: ${result.summary?.can_chi_nam || ''}`,note:'Sách nêu nhiều nhánh và quan điểm khác nhau; chưa xét toàn bộ gia giảm.'});
  const phongLuu = any(m,['Đà la','Hỏa tinh']);
  add('phong-luu-thai-truong','Phong lưu thái trượng',410,branch==='Dần' && at(m,'Tham lang') && phongLuu.length>0,
    [...needs(['Tham lang'],m),...needs(phongLuu,m)],four,
    {condition:'Tham Lang thủ Mệnh Dần đồng cung Đà La hoặc Hỏa Tinh.',note:'Chỉ xét nhánh đồng cung, không tự suy diễn tính cách; chưa xét nhánh biến cách.'});
  add('tham-xuong-tham-khuc','Tham Xương Tham Khúc',409,at(m,'Tham lang') && all(four,['Văn xương','Văn khúc']),
    [...needs(['Tham lang'],m),...needs(['Văn xương','Văn khúc'],four)],four,
    {condition:'Tham Lang thủ Mệnh; Văn Xương và Văn Khúc ở tam phương tứ chính Mệnh.',note:'Chỉ xét nhánh Tham Lang thủ Mệnh; sách còn xét cách ở các cung khác.'});
  add('loc-van-cung-menh','Lộc Văn củng Mệnh',620,at(m,'Lộc tồn') && all(four,['Văn xương','Văn khúc']),
    [...needs(['Lộc tồn'],m),...needs(['Văn xương','Văn khúc'],four)],four,
    {condition:'Lộc Tồn thủ Mệnh; Văn Xương và Văn Khúc ở tam phương tứ chính Mệnh.',note:'Chỉ xét vị trí các sao; chưa khẳng định không có sao xấu như sách yêu cầu khi luận mức độ.'});
  const cuCoGood = any(m,['Văn xương','Tả phù','Hữu bật','Lộc tồn','Hóa khoa','Hóa quyền','Hóa lộc']);
  const isMale = norm(result.summary?.gioi_tinh) === 'nam';
  add('cu-co-dong-lam','Cự Cơ đồng lâm',152,branch==='Mão' && isMale && yes(['Ất','Bính','Tân'],year) && all(m,['Cự môn','Thiên cơ']) && cuCoGood.length>0,
    [...needs(['Cự môn','Thiên cơ'],m),...needs(cuCoGood.slice(0,1),m)],m,
    {condition:'Nam; năm Ất, Bính hoặc Tân; Mệnh Mão đồng cung Cự Môn, Thiên Cơ và ít nhất một cát tinh trong nhóm đã kiểm tra.',extraEvidence:`Giới tính: ${result.summary?.gioi_tinh}; can năm sinh: ${year}`,note:'Sách ghi Văn Phúc nhưng có thể là sai chữ; chưa tự thay bằng Văn Khúc. Điều kiện nam được lấy theo đúng lời sách, không phải đánh giá về giới.'});
  add('kim-du-phu-ngu-gia','Kim dư phù ngự giá',105,at(m,'Tử vi') && sunMoon,
    [...needs(['Tử vi'],m),...needs(['Thái dương','Thái âm'],[...adjacent1,...adjacent2])],four,
    {condition:'Tử Vi thủ Mệnh; Thái Dương và Thái Âm ở hai cung kề, mỗi sao một bên.',note:'Sách lưu ý cách an sao thông thường không thể có Nhật Nguyệt đồng thời kẹp Tử Vi; chỉ nhận diện cấu trúc nếu dữ liệu thực sự có.'});
  add('kinh-duong-luc-si','Kình Dương phùng Lực Sĩ',666,all(m,['Kình dương','Lực sĩ']),
    needs(['Kình dương','Lực sĩ'],m),m,
    {condition:'Kình Dương và Lực Sĩ cùng thủ Mệnh.',note:standardNote});
  add('hinh-tu-giap-an','Hình tù giáp ấn',303,yes(['Tý','Ngọ'],branch) && all(m,['Liêm trinh','Thiên tướng','Kình dương']),
    needs(['Liêm trinh','Thiên tướng','Kình dương'],m),m,
    {condition:'Liêm Trinh, Thiên Tướng và Kình Dương đồng cung Mệnh tại Tý hoặc Ngọ.',note:'Chỉ xác nhận tổ hợp bản mệnh. Sách còn yêu cầu điều kiện Lưu Niên khi luận sự việc; không dự đoán sự kiện.'});
  const liemThanhLoc = branch==='Mùi' && norm(year)==='giáp' && all(m,['Liêm trinh','Hóa lộc']);
  const liemThanhTon = yes(['Dần','Thân'],branch) && all(m,['Liêm trinh','Lộc tồn']);
  add('liem-trinh-thanh-bach','Liêm Trinh thanh bạch',304,liemThanhLoc || liemThanhTon,
    needs(liemThanhLoc?['Liêm trinh','Hóa lộc']:['Liêm trinh','Lộc tồn'],m),m,
    {condition:liemThanhLoc?'Liêm Trinh và Hóa Lộc đồng cung Mệnh Mùi, năm Giáp.':'Liêm Trinh và Lộc Tồn đồng cung Mệnh Dần hoặc Thân.',extraEvidence:liemThanhLoc?`Can năm sinh: ${year}`:'',note:'Đối chiếu hẹp nhánh Lộc Tồn đồng cung; chưa kết luận toàn bộ gia giảm.'});
  add('thien-phu-trieu-vien','Thiên Phủ triều viên',304,branch==='Tuất' && all(m,['Thiên phủ','Liêm trinh']) && good.length>0,
    [...needs(['Thiên phủ','Liêm trinh'],m),...plusGood()],four,
    {condition:'Thiên Phủ và Liêm Trinh đồng cung Mệnh Tuất; có ít nhất một cát tinh nhóm sách nêu trong tam phương tứ chính.',note:'Sách còn yêu cầu không có sát tinh; chưa xác nhận điều kiện loại trừ này.'});
  add('nhat-sinh-co-ban','Nhất sinh cô bần',584,yes(['Mão','Dậu'],branch) && at(m,'Phá quân'),
    needs(['Phá quân'],m),m,
    {condition:'Phá Quân thủ Mệnh tại Mão hoặc Dậu.',note:'Tên cách theo sách; chỉ đối chiếu vị trí sao, không suy diễn hoàn cảnh sống.'});
  const tuSat = any(four,['Kình dương','Đà la','Hỏa tinh','Linh tinh']);
  add('cuc-cu-mao-dau','Cực cư Mão Dậu',105,yes(['Mão','Dậu'],branch) && all(m,['Tử vi','Tham lang']) && tuSat.length>0,
    [...needs(['Tử vi','Tham lang'],m),...needs(tuSat,four)],four,
    {condition:'Tử Vi và Tham Lang đồng cung Mệnh Mão hoặc Dậu; có ít nhất một trong Kình Dương, Đà La, Hỏa Tinh, Linh Tinh ở tam phương tứ chính.',note:'Chỉ xét nhánh gặp một trong tứ sát; sách còn nêu các sao và điều kiện gia giảm khác.'});
  const locMenh = any(m,['Lộc tồn','Hóa lộc']);
  const locPha = at(m,'Hóa kỵ') || all(m,['Thiên không','Địa kiếp']);
  add('loc-phung-xung-pha','Lộc phùng xung phá',716,locMenh.length>0 && locPha,
    [...needs(locMenh,m),...needs(at(m,'Hóa kỵ')?['Hóa kỵ']:['Thiên không','Địa kiếp'],m)],m,
    {condition:'Mệnh có Lộc Tồn hoặc Hóa Lộc, đồng cung Hóa Kỵ hoặc đồng cung cả Thiên Không và Địa Kiếp.',note:'Chỉ xét nhánh đồng cung Mệnh; sách còn bàn vận hạn và điều kiện gia giảm.'});
  const vanSat=any(four,['Kình dương','Đà la','Hỏa tinh','Linh tinh','Địa không','Địa kiếp','Thiên hình','Hóa kỵ']);
  add('van-tinh-that-vi','Văn tinh thất vị',619,yes(['Dần','Ngọ','Tuất'],branch) && all(m,['Văn xương','Văn khúc']) && vanSat.length>0,
    [...needs(['Văn xương','Văn khúc'],m),...needs(vanSat,four)],four,
    {condition:'Văn Xương và Văn Khúc đồng cung Mệnh Dần, Ngọ hoặc Tuất; có ít nhất một sát/kỵ tinh trong nhóm được xét tại tam phương tứ chính.',note:'Vị trí hãm theo mục PDF 619; không suy đoán việc thi cử hay cuộc sống.'});

  add('nhat-nguyet-giap-tai','Nhật nguyệt giáp tài',233, at(m,'Vũ khúc') && sunMoon,
    [...needs(['Vũ khúc'],m),...needs(['Thái dương','Thái âm'],[...adjacent1,...adjacent2])],four,
    {condition:'Vũ Khúc thủ Mệnh; Thái Dương và Thái Âm ở hai cung kề Mệnh, mỗi sao một bên.',note:standardNote});
  add('cu-co-dau','Cự Cơ hóa Dậu',153, branch==='Dậu' && all(m,['Cự môn','Thiên cơ','Hóa kỵ']),
    needs(['Cự môn','Thiên cơ','Hóa kỵ'],m),m,
    {condition:'Cự Môn, Thiên Cơ và Hóa Kỵ đồng cung Mệnh tại Dậu.',note:'Chỉ xác nhận tổ hợp; sách có nhiều trường hợp gia giảm, không suy kết luận về tính cách hay số phận.'});
  add('thach-trung','Thạch trung ẩn ngọc',447, yes(['Tý','Ngọ'],branch) && yes(['Tân','Quý'],year) && at(m,'Cự môn') && good.length>0,
    [...needs(['Cự môn'],m),...plusGood()],four,
    {condition:'Cự Môn thủ Mệnh tại Tý hoặc Ngọ; năm Tân hoặc Quý; có ít nhất một cát tinh trong nhóm sách nêu ở tam phương tứ chính.',
      quote:'Tý Ngọ Cự Môn, thạch trung ẩn ngọc',note:'Chỉ xét nhánh Tân/Quý được nêu là nhập cách; chưa luận các năm khác.',extraEvidence:`Can năm sinh: ${year}`});
  add('tham-vu','Tham Vũ đồng hành',233, yes(['Sửu','Mùi'],branch) && menh.than_cu === true && all(m,['Tham lang','Vũ khúc']) && good.length>0,
    [...needs(['Tham lang','Vũ khúc'],m),...plusGood()],four,
    {condition:'Mệnh và Thân đồng cung tại Sửu hoặc Mùi, Vũ Khúc–Tham Lang đồng thủ; tam phương tứ chính có ít nhất một cát tinh trong nhóm sách nêu.',
      quote:'Tham Vũ mộ trung cư, tam thập tài phát phúc',note:'Chỉ xét trường hợp Mệnh–Thân đồng cung; chưa xét nhánh Thìn–Tuất hay các gia giảm.'});
  for (const [star,id,name,page] of [['Hỏa tinh','hoa-tham','Tam hợp Hỏa Tham',408],['Linh tinh','linh-tham','Tham Linh triều viên',409]]) {
    add(id,name,page,at(m,'Tham lang') && at(tamHop,star), [...needs(['Tham lang'],m),...needs([star],tamHop)],tamHop,
      {condition:`Tham Lang thủ Mệnh; ${star} ở Mệnh hoặc hai cung tam hợp Mệnh.`,note:'Chỉ xét đồng cung/tam hợp; chưa xếp mức độ hoặc xét các sao gia giảm.'});
  }
  const sat = ['Thất sát'];
  add('sat-trieu','Thất Sát triều đấu',549, yes(['Thân','Ngọ'],branch) && at(m,'Thất sát') && good.length>0,
    [...needs(sat,m),...plusGood()],four,
    {condition:'Thất Sát thủ Mệnh tại Thân hoặc Ngọ; có ít nhất một cát tinh trong nhóm sách nêu ở tam phương tứ chính.',
      quote:'Thất Sát triều đấu, tước lộc vinh xương',quotePage:550,note:'Chưa xét sát tinh hay gia giảm được sách nêu.'});
  add('sat-nguong','Thất Sát ngưỡng đấu',549, yes(['Dần','Tý'],branch) && at(m,'Thất sát') && good.length>0,
    [...needs(sat,m),...plusGood()],four,
    {condition:'Thất Sát thủ Mệnh tại Dần hoặc Tý; có ít nhất một cát tinh trong nhóm sách nêu ở tam phương tứ chính.',note:'Chưa xét sát tinh hay gia giảm được sách nêu.'});
  add('hung-tuc','Hùng túc triều viên',550, branch==='Mùi' && all(m,['Liêm trinh','Thất sát']), needs(['Liêm trinh','Thất sát'],m),m,
    {condition:'Liêm Trinh và Thất Sát đồng cung Mệnh tại Mùi.',quote:'Liêm Trinh Thất Sát, phản vi tích phú chi nhân',note:'Chỉ nhận diện Liêm Sát tại Mùi, không xác nhận đầy đủ Quyền tinh triều viên theo PDF 302 (còn điều kiện không thêm Sát). Không áp dụng câu phú này cho Liêm Sát tại Sửu.'});
  // Phú được kiểm tra độc lập: điều kiện của một câu không nhất thiết là
  // điều kiện đầy đủ của một cách cục. Mỗi câu giữ nguồn và phạm vi riêng.
  const sayings = [];
  const say = (id, name, pdfPage, matches, required, condition, quote, note, extraEvidence = '') => {
    if (!matches) return;
    const evidence = required.map(({name, area}) => {
      const p = at(area, name);
      return p ? `${name} · ${p.cung} (${p.dia_chi})` : '';
    }).filter(Boolean);
    sayings.push({id, name, pdfPage, printedPage:pdfPage-10, evidence, condition, quote, note, extraEvidence});
  };
  const general = 'Cổ ngữ để tham khảo, không tự kết luận cát/hung; chưa xét toàn bộ điều kiện gia giảm.';
  say('phu-co-luong-thin-tuat','Cơ Lương đồng cung Thìn Tuất',155,
    yes(['Thìn','Tuất'],branch) && all(m,['Thiên cơ','Thiên lương']), needs(['Thiên cơ','Thiên lương'],m),
    'Thiên Cơ, Thiên Lương đồng cung Mệnh tại Thìn hoặc Tuất.',
    'Thiên Cơ Thiên Lương đồng Thìn Tuất, tất hữu cao nghệ tùy thân.',general);
  const coLuongHoi = ['Thiên cơ','Thiên lương','Tả phù','Hữu bật','Văn xương','Văn khúc'];
  say('phu-co-luong-hoi','Cơ Lương hội Tả Hữu Xương Khúc',156,
    at(m,'Thiên cơ') && all(four,coLuongHoi), needs(coLuongHoi,four),
    'Thiên Cơ thủ Mệnh; Thiên Lương, Tả Phù, Hữu Bật, Văn Xương, Văn Khúc ở tam phương tứ chính.',
    'Cơ Lương Tả Hữu Xương Khúc hội, văn vi quý hiển, võ vi trung lương',general);
  say('phu-co-am-dan-than','Thiên Cơ Thái Âm Dần Thân',155,
    yes(['Dần','Thân'],branch) && all(m,['Thiên cơ','Thái âm']), needs(['Thiên cơ','Thái âm'],m),
    'Thiên Cơ và Thái Âm đồng cung Mệnh tại Dần hoặc Thân.',
    'Thiên Cơ Thái Âm đồng cư Dần Thân, nan miễn bạt thiệp tha hương',general);
  say('phu-co-cu-mao-dau','Thiên Cơ Cự Môn Mão Dậu',157,
    yes(['Mão','Dậu'],branch) && all(m,['Thiên cơ','Cự môn']), needs(['Thiên cơ','Cự môn'],m),
    'Thiên Cơ và Cự Môn đồng cung Mệnh tại Mão hoặc Dậu.',
    'Thiên Cơ dư Cự Môn đồng Mão Dậu, tất thoái tổ nhi tự hưng',general);
  say('phu-tu-pha-nam','Tử Vi Phá Quân theo can năm',113,
    yes(['Giáp','Ất','Mậu','Kỷ','Canh'],year) && all(m,['Tử vi','Phá quân']),needs(['Tử vi','Phá quân'],m),
    'Tử Vi và Phá Quân đồng cung Mệnh; can năm Giáp, Ất, Mậu, Kỷ hoặc Canh.',
    'Tử Vi Phá Quân tọa mệnh, giáp ất mậu kỷ canh niên nhân, phú quý kham kỳ',general,`Can năm sinh: ${year}`);
  say('phu-tham-hoa','Tham Lang gặp Hỏa Tinh',409, all(m,['Tham lang','Hỏa tinh']),needs(['Tham lang','Hỏa tinh'],m),
    'Tham Lang và Hỏa Tinh đồng cung Mệnh.', 'Tham Lang ngộ hỏa tất anh hùng',
    'Chỉ đối chiếu nhánh đồng cung; sách cũng đề cập tam hợp và các yếu tố gia giảm.');
  say('phu-tham-linh','Tham Lang gặp Linh Tinh',409, yes(['Thìn','Tuất','Sửu','Mùi'],branch) && all(m,['Tham lang','Linh tinh']),needs(['Tham lang','Linh tinh'],m),
    'Tham Lang và Linh Tinh đồng cung Mệnh.', 'Tham Lang canh đắc dư linh phùng, nhập miếu cung trung phúc khí long',
    'Chỉ đối chiếu nhánh đồng cung tại tứ mộ, chưa xét các yếu tố gia giảm.');
  const doi = [house(6)];
  say('phu-liem-xuong','Liêm Trinh gặp Văn Xương',302,
    yes(['Dần','Thân'],branch) && at(m,'Liêm trinh') && all(doi,['Văn xương','Văn khúc']),
    [...needs(['Liêm trinh'],m),...needs(['Văn xương','Văn khúc'],doi)],
    'Liêm Trinh tại Mệnh Dần hoặc Thân; Văn Xương và Văn Khúc ở đối cung.',
    'Liêm Trinh ngộ Văn Xương, hảo lễ lạc',
    'Đối chiếu hẹp trường hợp hai Văn tinh ở đối cung; sách dùng từ củng chiếu.');
  say('phu-luong-ngo','Thiên Lương tại Ngọ',514,
    branch==='Ngọ' && at(m,'Thiên lương') && at(doi,'Thái dương') && good.length>0,
    [...needs(['Thiên lương'],m),...needs(['Thái dương'],doi),...plusGood()],
    'Thiên Lương thủ Mệnh tại Ngọ, Thái Dương đối cung, có ít nhất một cát tinh trong nhóm sách nêu ở tam phương tứ chính.',
    'Lương cư ngọ vị, quan tư thanh hiển',
    'Sách có các quan điểm khác nhau về can năm; không xếp mức độ hay tự khẳng định kết luận.');
  say('phu-quyen-loc','Quyền Lộc trùng phùng',733, all(four,['Hóa quyền','Hóa lộc']),needs(['Hóa quyền','Hóa lộc'],four),
    'Hóa Quyền và Hóa Lộc cùng thuộc tam phương tứ chính Mệnh.',
    'Quyền Lộc trùng phùng, tài quan song mỹ',general);
  const locMa = any(four,['Lộc tồn','Hóa lộc']);
  say('phu-loc-ma','Lộc Mã giao trì',715, at(four,'Thiên mã') && locMa.length>0,
    [...needs(['Thiên mã'],four),...needs(locMa,four)],
    'Thiên Mã và ít nhất một trong Lộc Tồn, Hóa Lộc thuộc tam phương tứ chính Mệnh.',
    'Lộc Mã tối hỉ giao trì',general);
  say('phu-ma-dau','Tham Kình tại Ngọ năm Bính Tuất',271,
    branch==='Ngọ' && norm(result.summary?.can_chi_nam)==='bính tuất' && all(m,['Tham lang','Kình dương']),
    needs(['Tham lang','Kình dương'],m),
    'Tham Lang và Kình Dương đồng cung Mệnh tại Ngọ; năm sinh Bính Tuất.',
    'Tham Lang Kình Dương cư Ngọ vị, Bính Tuất sinh niên trấn biên cương',
    'Chỉ xét đúng năm ghi trong câu; tác giả cũng nêu các quan điểm khác và cảnh báo cần xét sát tinh.',`Năm sinh: ${result.summary?.can_chi_nam}`);
  const maKhong = any(m,['Địa không','Địa kiếp']);
  const triet = menh.triet === true;
  say('phu-ma-khong','Thiên Mã gặp Không Kiếp hoặc Triệt',727, at(m,'Thiên mã') && (maKhong.length>0 || triet),
    [...needs(['Thiên mã'],m),...needs(maKhong,m)],
    'Thiên Mã thủ Mệnh cùng Địa Không hoặc Địa Kiếp, hoặc cung Mệnh có Triệt.',
    'Mã ngộ Không Vong, chung thân bôn tẩu',
    'Theo giải thích tại PDF 727; không đồng nhất Tuần với Triệt. Chỉ xét đồng cung, không suy diễn sự kiện.', triet ? `Triệt · ${menh.cung} (${menh.dia_chi})` : '');
  const otherGood = good.filter(x => !yes(['Văn xương','Văn khúc'],x));
  say('phu-xuong-khuc','Văn Xương Văn Khúc',619,
    yes(['Sửu','Mùi'],branch) && menh.than_cu===true && all(m,['Văn xương','Văn khúc']) && otherGood.length>0,
    [...needs(['Văn xương','Văn khúc'],m),...needs(otherGood.slice(0,1),four)],
    'Mệnh và Thân cùng Sửu hoặc Mùi, Xương Khúc đồng cung, có ít nhất một cát tinh trong tam phương tứ chính.',
    'Văn Xương Văn Khúc, vi nhân đa học đa năng',
    'Chỉ xét trường hợp Mệnh–Thân đồng cung Sửu/Mùi trong mục Văn Quế Văn Hóa.');
  say('phu-phu-cung-xuong','Tả Phù củng Văn Xương',619,
    at(m,'Văn xương') && at(doi,'Tả phù'), [...needs(['Văn xương'],m),...needs(['Tả phù'],doi)],
    'Văn Xương thủ Mệnh, Tả Phù ở đối cung.', 'Phù tinh củng mệnh tối kham ngôn',
    'Chỉ trích vế đầu; củng chiếu được đối chiếu theo nghĩa đối cung trong sách.');
  const tai = raw.filter(p => norm(p.cung)==='tài bạch');
  say('phu-co-nguyet-tai','Cơ Nguyệt đồng cung Tài Bạch',180,
    tai.length===1 && all(tai,['Thiên cơ','Thái âm','Lộc tồn','Hóa lộc']),
    needs(['Thiên cơ','Thái âm','Lộc tồn','Hóa lộc'],tai),
    'Thiên Cơ, Thái Âm, Lộc Tồn và Hóa Lộc cùng ở cung Tài Bạch.',
    'Thiên Cơ Thái Âm đồng cư Tài Bạch, khiến Lộc Tồn Hóa Lộc, vi tài phú chi quan',
    'Cách hiểu hẹp là bốn sao cùng cung Tài; từ “khiến” trong sách cần đối chiếu thêm.');
  return {items, sayings, error:''};
}
