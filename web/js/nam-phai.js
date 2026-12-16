// Mệnh Lý Thiên Cơ – Tử Vi Nam Phái. Chỉ đối chiếu các nhánh có nguồn,
// không lấy kết quả từ bộ cũ của Python hay từ bảng phi hóa theo can cung.
import { NAM_PHAI_RULES } from './nam-phai-catalog.js';
import { chartContext, norm, yes, needs, placeName, GOOD, CAT_HOA, LUC_SAT, SAT_KY, VAN, NHAT_NGUYET } from './nam-phai-chart.js';
import { matchMainStars } from './nam-phai-chinh-tinh.js';
import { matchOtherStars } from './nam-phai-phu-tinh.js';

// Tách dấu hiệu phá cách khỏi tổ hợp sao. Chỉ những mục nói rõ yếu tố phá
// mới được chú thích. Khác với điều kiện bắt buộc “không có ...” của từng cách.
const breaking = {
  'minh-chau': [49, ['Kình dương'], 'm'],
  'tu-phu-giap-menh': [51, LUC_SAT],
  'nguyet-lang-thien-mon': [373, LUC_SAT, 'm'],
  'co-nguyet': [152, LUC_SAT],
  'khoi-viet-giap-menh': [654, LUC_SAT],
  'nhat-chieu-loi-mon': [195, LUC_SAT],
  'hoa-tinh-phan-quy': [272, ['Hỏa tinh','Linh tinh','Địa không','Địa kiếp']],
  'phu-tuong-trieu-vien': [342, SAT_KY],
  'sat-trieu': [550, LUC_SAT],
  'sat-nguong': [550, LUC_SAT],
  'van-que-van-hoa': [619, LUC_SAT],
};
const standardNote = 'Chỉ xét các điều kiện trên; chưa tự luận mức độ cát/hung hoặc toàn bộ yếu tố bổ sung trong sách.';

export function matchNamPhai(result) {
  const ctx = chartContext(result);
  const items = [], sayings = [];
  if (ctx.error) return {items, sayings, error:ctx.error};

  const add = (id, matches, required, extra) => {
    if (!matches) return;
    const evidence = ctx.proof(required);
    if (!evidence?.length) return;
    const rule = NAM_PHAI_RULES.get(id);
    const pdfPage = extra.pdfPage ?? rule.pdfPage;
    const item = {id, name:rule.name, pdfPage, printedPage:pdfPage-10, evidence, note:standardNote, ...extra};
    if (rule.limitation) item.limitation = rule.limitation;
    if (breaking[id]) {
      const [page, names, scope='four'] = breaking[id];
      const area = ctx[scope];
      const factors = ctx.any(area,names);
      if (factors.length) item.breaking = {page, evidence:ctx.proof(needs(factors,area))};
    }
    items.push(item);
  };
  matchPatterns(ctx, add);
  matchMainStars(ctx, add);
  matchOtherStars(ctx, add, result);
  matchSayings(ctx, (id, name, pdfPage, matches, required, condition, quote, note, extraEvidence = '') => {
    if (!matches) return;
    const evidence = ctx.proof(required);
    if (evidence?.length) sayings.push({id, name, pdfPage, printedPage:pdfPage-10, evidence, condition, quote, note, extraEvidence, kind:'saying'});
  });
  return {items, sayings, error:''};
}

function matchPatterns(ctx, add) {
  const {menh, m, branch, byBranch, tamHop, four, opposite, sides, tamChieu, hop, than, thanMenh,
    at, all, any, none, split, flank, year, canChi, gender, primary, good, plusGood, noMain,
    around, position, palace, branchOf} = ctx;
  const twoLoc = ['Lộc tồn','Hóa lộc'];
  const locTamHop = split(tamHop,...twoLoc);
  add('song-loc', all(four,twoLoc), needs(twoLoc,four),
    {condition:'Lộc Tồn và Hóa Lộc ở Mệnh, Tài, Quan hoặc Di.', quote:'Song lộc trùng phùng, chung thân phú quý', quotePage:714,
      note:locTamHop ? 'Hai Lộc ở hai cung trong tam hợp, còn gọi Song Lộc triều viên (PDF 714, 719). Chỉ tính một tổ hợp.' :
        'Song Lộc triều viên (PDF 714) nêu cùng điều kiện nên chỉ tính một tổ hợp. PDF 719 còn phân biệt đồng cung, đối cung và tam phương.'});
  add('tam-ky', all(four,['Hóa lộc','Hóa quyền','Hóa khoa']), needs(['Hóa lộc','Hóa quyền','Hóa khoa'],four),
    {condition:'Ba Hóa Lộc, Quyền, Khoa cùng ở tam phương tứ chính Mệnh.', quote:'Khoa Quyền Lộc củng, danh dự chiêu chương', quotePage:733});
  const coNguyet = ['Thiên cơ','Thái âm','Thiên đồng','Thiên lương'];
  const coTamHop = all(tamHop,coNguyet);
  const hoiVan = any(tamHop,VAN);
  const coThanMenh = than && than !== menh && all(thanMenh,coNguyet) && hoiVan.length;
  add('co-nguyet', coTamHop || coThanMenh,
    coTamHop ? needs(coNguyet,tamHop) : [...needs(coNguyet,thanMenh), ...needs(hoiVan,tamHop)],
    {condition:coTamHop ? 'Bốn sao Cơ, Nguyệt, Đồng, Lương trong ba cung Mệnh–Tài–Quan.' :
      'Bốn sao Cơ, Nguyệt, Đồng, Lương tại Mệnh và Thân; có Xương hoặc Khúc ở Mệnh–Tài–Quan.',
      quote:'Cơ, Nguyệt, Đồng, Lương tác lại nhân', extraEvidence:!coTamHop && than ? `Thân cư ${placeName(than)}` : ''});
  const coLuong = ['Thiên cơ','Thiên lương'];
  const coLuongDi = noMain(menh) && all(opposite,coLuong);
  add('co-luong', yes(['Thìn','Tuất'],branch) && good.length,
    [...needs(coLuong,coLuongDi ? opposite : m),...plusGood()], {
      pdfPage:coLuongDi ? 156 : 151,
      condition:(coLuongDi ? 'Mệnh Thìn/Tuất vô chính diệu, Thiên Cơ và Thiên Lương cùng ở Thiên Di.' :
        'Mệnh Thìn hoặc Tuất đồng cung Thiên Cơ, Thiên Lương.') + ' Có ít nhất một cát tinh tại tam phương tứ chính.',
      note:'Nhánh chính ở PDF 151. PDF 156 còn nêu trường hợp ở Thiên Di. Quy ước gặp cát tinh trong tam phương tứ chính.'});
  add('tu-phu', yes(['Dần','Thân'],branch) && all(m,['Tử vi','Thiên phủ']) && good.length>0,
    [...needs(['Tử vi','Thiên phủ'],m),...plusGood()],
    {condition:'Mệnh tại Dần hoặc Thân có Tử Vi, Thiên Phủ đồng cung và ít nhất một cát tinh trong nhóm sách nêu tại tam phương tứ chính.'});
  add('cu-nhat', yes(['Dần','Thân'],branch) && good.length>0,
    [...needs(['Cự môn','Thái dương'],m),...plusGood()],
    {condition:`Mệnh ${branch} có Cự Môn, Thái Dương đồng cung và ít nhất một cát tinh trong nhóm sách nêu ở tam phương tứ chính.`,
      quote:branch==='Dần' ? 'Cự Nhật đồng cung, quan phong tam đại' : '',
      note:branch==='Thân' ? 'Sách xếp nhánh tại Thân là thứ cách (PDF 194, 451); không áp câu phú của nhánh Dần.' : 'Chưa xếp thượng cách hoặc xét đầy đủ sát tinh.'});
  add('nhat-ngo', branch==='Ngọ' && primary('Thái dương') && good.length>0,
    [...needs(['Thái dương'],m),...plusGood()],
    {condition:'Mệnh tại Ngọ, Thái Dương là chính tinh duy nhất và có ít nhất một cát tinh trong nhóm sách nêu ở tam phương tứ chính.',
      quote:'Thái Dương cư Ngọ, vị chi nhật lệ trung thiên', note:'Trích ngắn; chưa xét Không Kiếp và các điều kiện nâng/giảm của sách.'});
  add('duong-luong-xuong-loc', branch==='Mão' && norm(year)==='ất' && all(m,['Thái dương','Thiên lương','Văn xương','Lộc tồn']),
    needs(['Thái dương','Thiên lương','Văn xương','Lộc tồn'],m),
    {condition:'Năm Ất; Mệnh Mão đồng cung Thái Dương, Thiên Lương, Văn Xương, Lộc Tồn.',
      quote:'Thiên Lương Thái Dương Xương Lộc hội, lư truyền đệ nhất danh', quotePage:196, extraEvidence:`Can năm sinh: ${year}`});
  add('nhat-nguyet-binh-minh',
    branch==='Sửu' && yes(['Tân','Ất'],year) && at([byBranch.get('Tỵ')],'Thái dương') && at([byBranch.get('Dậu')],'Thái âm'),
    [...needs(['Thái dương'],[byBranch.get('Tỵ')]),...needs(['Thái âm'],[byBranch.get('Dậu')])],
    {condition:'Mệnh Sửu, Thái Dương tại Tỵ, Thái Âm tại Dậu; năm sinh Tân hoặc Ất.',note:'Sách còn xét các năm khác và lục sát; bộ này chỉ kiểm tra nhánh Tân/Ất.',extraEvidence:`Can năm sinh: ${year}`});
  add('minh-chau', branch==='Mùi' && at([byBranch.get('Mão')],'Thái dương') && at([byBranch.get('Hợi')],'Thái âm'),
    [...needs(['Thái dương'],[byBranch.get('Mão')]),...needs(['Thái âm'],[byBranch.get('Hợi')])],
    {condition:'Mệnh tại Mùi, Thái Dương tại Mão, Thái Âm tại Hợi.'});
  const adjacent = sides(menh);
  const sunMoon = flank('Thái dương','Thái âm');
  add('phu-cung-van-tinh',at(m,'Văn xương') && at(opposite,'Tả phù'),
    [...needs(['Văn xương'],m),...needs(['Tả phù'],opposite)],
    {condition:'Văn Xương thủ Mệnh, Tả Phù ở đối cung củng chiếu.'});
  add('duong-da-giap',at(m,'Lộc tồn') && flank('Kình dương','Đà la'),
    [...needs(['Lộc tồn'],m),...needs(['Kình dương','Đà la'],adjacent)],
    {condition:'Lộc Tồn thủ Mệnh, Kình Dương và Đà La ở hai cung kề Mệnh, mỗi sao một bên.'});
  add('song-loc-giap',flank('Lộc tồn','Hóa lộc'),
    needs(['Lộc tồn','Hóa lộc'],adjacent),
    {condition:'Lộc Tồn và Hóa Lộc ở hai cung kề Mệnh, mỗi sao một bên.'});
  add('pha-am-dieu',
    yes(['Hợi','Tý','Sửu'],branch) && at(m,'Phá quân') && any(m,['Văn xương','Văn khúc']).length>0,
    [...needs(['Phá quân'],m),...needs(any(m,['Văn xương','Văn khúc']),m)],
    {condition:'Mệnh Hợi, Tý hoặc Sửu có Phá Quân đồng cung Văn Xương hoặc Văn Khúc.',note:'Sách ghi Xương hoặc Khúc nhưng đoạn sau nhấn mạnh Văn Khúc; cần đối chiếu và xét gia giảm.'});
  const anhGood = any(four, GOOD.filter(s => !VAN.includes(s)));
  add('anh-tinh-nhap-mieu', yes(['Tý','Ngọ'],branch) && year && !yes(['Bính','Mậu'],year) && anhGood.length,
    [...needs(['Phá quân'],m),...needs(anhGood.slice(0,1),four)],
    {condition:'Phá Quân thủ Mệnh tại Tý hoặc Ngọ; không phải năm Bính, Mậu; có Lộc Tồn, cát Hóa, Tả, Hữu, Khôi hoặc Việt tại tam phương tứ chính.',
      extraEvidence:`Can năm sinh: ${year}`, note:'PDF 584 loại năm Bính, Mậu. Chưa phân thượng cách.'});

  const loc = any(four,['Lộc tồn','Hóa lộc']);
  add('loc-ma-giao-tri',at(four,'Thiên mã') && loc.length>0,
    [...needs(['Thiên mã'],four),...needs(loc,four)],
    {condition:'Thiên Mã và Lộc Tồn hoặc Hóa Lộc ở tam phương tứ chính Mệnh.'});
  const minhAm = (at(m,'Lộc tồn') && at(hop,'Hóa lộc')) || (at(m,'Hóa lộc') && at(hop,'Lộc tồn'));
  add('minh-loc-am-loc',minhAm,
    needs(['Lộc tồn','Hóa lộc'],[...m,...hop]),
    {condition:'Lộc Tồn hoặc Hóa Lộc ở Mệnh; sao Lộc còn lại ở địa chi lục hợp với Mệnh.',note:'Chỉ kiểm tra hai Lộc theo lục hợp; sách còn xét can năm, cung Điền Trạch và các điều kiện khác.'});
  const locUyenUong = than && (all(m,['Lộc tồn','Hóa lộc']) ||
    (at(m,'Lộc tồn') && at([than],'Hóa lộc')) || (at(m,'Hóa lộc') && at([than],'Lộc tồn')));
  add('loc-hop-uyen-uong',locUyenUong,
    needs(['Lộc tồn','Hóa lộc'],thanMenh),
    {condition:'Lộc Tồn và Hóa Lộc cùng ở Mệnh hoặc phân bố trong hai cung Mệnh và Thân; xác định duy nhất cung Thân.'});
  add('tai-loc-giap-ma',at(m,'Thiên mã') && flank('Vũ khúc','Hóa lộc'),
    [...needs(['Thiên mã'],m),...needs(['Vũ khúc','Hóa lộc'],adjacent)],
    {condition:'Thiên Mã thủ Mệnh; Vũ Khúc và Hóa Lộc ở hai cung kề Mệnh, mỗi sao một bên.',note:'Sách lưu ý giáp cách này miễn cưỡng; chưa xét điều kiện bổ sung và gia giảm.'});
  add('tai-an-toa-ma',yes(['Dần','Thân'],branch) && all(m,['Vũ khúc','Thiên tướng','Thiên mã']) && good.length>0,
    [...needs(['Vũ khúc','Thiên tướng','Thiên mã'],m),...plusGood()],
    {condition:'Mệnh Dần hoặc Thân đồng cung Vũ Khúc, Thiên Tướng, Thiên Mã; có ít nhất một cát tinh trong tam phương tứ chính.',note:'Sách yêu cầu gặp cát tinh nhưng không nêu rõ phạm vi; quy tắc dùng nhóm cát tinh được nêu trong các mục lân cận và tam phương tứ chính.'});
  add('tai-vi-tu-thu',all(m,['Liêm trinh','Vũ khúc']),needs(['Liêm trinh','Vũ khúc'],m),
    {condition:'Liêm Trinh và Vũ Khúc đồng cung Mệnh.'});
  add('tuong-tinh-dac-dia',yes(['Sửu','Thìn','Mùi','Tuất','Tý','Ngọ'],branch) && at(m,'Vũ khúc') && good.length>0,
    [...needs(['Vũ khúc'],m),...plusGood()],
    {condition:'Vũ Khúc thủ Mệnh tại Sửu, Thìn, Mùi, Tuất, Tý hoặc Ngọ; có ít nhất một cát tinh trong nhóm sách nêu ở tam phương tứ chính.',note:'Vị trí miếu/vượng lấy theo bảng Vũ Khúc ở PDF 233; chưa xét sát tinh.'});
  add('phu-bat-cung-chu',at(m,'Tử vi') && all(opposite,['Tả phù','Hữu bật']),
    [...needs(['Tử vi'],m),...needs(['Tả phù','Hữu bật'],opposite)],
    {condition:'Tử Vi thủ Mệnh; Tả Phù và Hữu Bật cùng ở đối cung.',note:'Chỉ kiểm tra nhánh hai sao ở đối cung theo giải thích “củng”; chưa suy rộng ra tam hợp.'});
  add('tho-tinh-nhap-mieu',branch==='Ngọ' && at(m,'Thiên lương') && at(opposite,'Thái dương') && good.length>0,
    [...needs(['Thiên lương'],m),...needs(['Thái dương'],opposite),...plusGood()],
    {condition:'Thiên Lương thủ Mệnh Ngọ, Thái Dương đối cung; có ít nhất một cát tinh nhóm sách nêu ở tam phương tứ chính.',note:'Sách ghi các quan điểm bất đồng về can năm; không xếp mức độ cát/hung.'});
  const vanQuyMenh = vanDongMenh(ctx);
  const vanQuyDoi = yes(['Sửu','Mùi'],branch) && all(opposite,['Văn xương','Văn khúc']);
  const vanGood = any(four,GOOD.filter(x=>!yes(['Văn xương','Văn khúc'],x)));
  const vanArea = vanQuyMenh ? m : opposite;
  add('van-que-van-hoa',(vanQuyMenh || vanQuyDoi) && vanGood.length>0,
    [...needs(['Văn xương','Văn khúc'],vanArea),...needs(vanGood.slice(0,1),four)],
    {condition:vanQuyMenh ? 'Mệnh và Thân đều thuộc Sửu/Mùi, Văn Xương và Văn Khúc đồng cung Mệnh; có thêm cát tinh ở tam phương tứ chính.' :
      'Mệnh tại Sửu hoặc Mùi, Văn Xương và Văn Khúc cùng ở đối cung; có thêm cát tinh ở tam phương tứ chính.',
      extraEvidence:vanQuyMenh ? `Thân cư ${placeName(than)}` : '',
      note:'Yêu cầu thêm cát tinh khác ngoài hai Văn tinh. Xương Khúc đồng cung ở giờ Mão/Dậu, khi đó Thân cư Thiên Di (PDF 618–619).'});
  const hoaTinhDong = branch==='Tuất' && norm(year)==='đinh' && at(m,'Thiên đồng');
  const hoaTinhCu = branch==='Thìn' && norm(year)==='tân' && at(m,'Cự môn');
  add('hoa-tinh-phan-quy',hoaTinhDong || hoaTinhCu,
    needs([hoaTinhDong ? 'Thiên đồng':'Cự môn'],m),
    {condition:hoaTinhDong ? 'Thiên Đồng thủ Mệnh tại Tuất, can năm Đinh.' : 'Cự Môn thủ Mệnh tại Thìn, can năm Tân.',extraEvidence:`Can năm sinh: ${year}`,note:'Sách còn xét các sao Hóa và Lộc Tồn; kết quả này chưa xếp mức độ.'});
  add('chung-thuy-trieu-dong',yes(['Mão','Dậu'],branch) && all(m,['Phá quân','Văn xương','Văn khúc']),
    needs(['Phá quân','Văn xương','Văn khúc'],m),
    {condition:'Phá Quân, Văn Xương và Văn Khúc cùng thủ Mệnh tại Mão hoặc Dậu.',note:'Sách nêu Dần–Mão và sau đó Mão–Dậu không thống nhất; chỉ đối chiếu câu ghi rõ đồng cung Mão–Dậu, chưa xét gia giảm.'});
  add('luong-trung-hoa-cai',all(m,['Lộc tồn','Hóa lộc','Địa không','Địa kiếp']),
    needs(['Lộc tồn','Hóa lộc','Địa không','Địa kiếp'],m),
    {condition:'Lộc Tồn, Hóa Lộc, Địa Không và Địa Kiếp đồng cung Mệnh.',note:'Sách viết “Không và Kiếp”; ở đây đối chiếu hẹp Địa Không và Địa Kiếp, không đồng nhất Thiên Không hay Tuần/Triệt.'});

  // Các nhánh đối chiếu tiếp theo được chép từ mục cách cục có số trang ghi riêng.
  add('giap-de-dang-dung',at(m,'Hóa khoa') && at(tamChieu,'Hóa quyền'),
    [...needs(['Hóa khoa'],m),...needs(['Hóa quyền'],tamChieu)],
    {condition:'Hóa Khoa tại Mệnh, Hóa Quyền tại một trong hai cung tam hợp Mệnh.',note:'Đối chiếu hẹp hai cung tam hợp chiếu; chưa xét các diễn giải mở rộng.'});
  add('khoa-danh-hoi-loc',at(m,'Hóa khoa') && at(tamChieu,'Hóa lộc'),
    [...needs(['Hóa khoa'],m),...needs(['Hóa lộc'],tamChieu)],
    {condition:'Hóa Khoa tại Mệnh, Hóa Lộc tại một trong hai cung tam hợp Mệnh.',note:'Đối chiếu hẹp hai cung tam hợp chiếu; chưa xét các diễn giải mở rộng.'});
  add('khoa-minh-loc-am',at(m,'Hóa khoa') && at(hop,'Lộc tồn'),
    [...needs(['Hóa khoa'],m),...needs(['Lộc tồn'],hop)],
    {condition:'Hóa Khoa thủ Mệnh và Lộc Tồn ở cung có địa chi lục hợp với Mệnh.',note:'Sách có ví dụ can năm bị lỗi chữ; chỉ kiểm tra định nghĩa chung của mục.'});
  const hoaGiap = CAT_HOA.some(center => at(m,center) && flank(...CAT_HOA.filter(x=>x!==center)));
  add('khoa-quyen-loc-giap',hoaGiap,
    needs(CAT_HOA,[...m,...adjacent]),
    {condition:'Một trong ba Hóa Khoa, Quyền, Lộc tại Mệnh; hai Hóa còn lại ở hai cung kề Mệnh, mỗi sao một bên.',note:'Sách còn yêu cầu cát tinh miếu vượng và xét các năm sinh; kết quả này chỉ xác nhận cấu trúc ba Hóa.'});
  const dongAm = ['Thiên đồng','Thái âm'];
  const dien = palace('Điền trạch'), dienFour = around(dien);
  const dienCat = any(dienFour, GOOD.filter(s => !CAT_HOA.includes(s)));
  const dienHoa = any(dienFour,CAT_HOA), menhCat = any(tamHop,GOOD);
  const dongAmDien = branchOf(dien)==='Tý' && dienCat.length && dienHoa.length && menhCat.length;
  add('nguyet-sinh-thuong-hai', branch==='Tý' && good.length || dongAmDien,
    dongAmDien ? [...needs(dongAm,[dien]),...needs([dienCat[0],dienHoa[0]],dienFour),...needs([menhCat[0]],tamHop)] :
      [...needs(dongAm,m),...plusGood()],
    {condition:dongAmDien ? 'Đồng Âm ở Điền Trạch tại Tý, có cả cát tinh và cát Hóa ở tam phương tứ chính Điền; Mệnh–Tài–Quan cũng có cát tinh.' :
      'Thiên Đồng và Thái Âm tại Mệnh Tý; có ít nhất một cát tinh trong nhóm sách nêu ở tam phương tứ chính.',
      note:'Xét riêng hai nhánh Mệnh và Điền Trạch (PDF 270, 297); không dùng cát tinh bên Điền thay cho Mệnh.'});

  const maTham = yes(['Bính','Mậu'],year) && at(m,'Tham lang');
  const maDong = norm(canChi)==='bính tuất' && all(m,dongAm) && good.length;
  // Không coi bản ghi chỉ có Kình Dương, thiếu các chính tinh, là đủ để xác
  // nhận đơn thủ: kiểm tra cả thế đối diện của Mệnh Ngọ vô chính diệu (PDF 48).
  const maDon = noMain(menh) && all(opposite,dongAm);
  add('ma-dau-doi-tien', branch==='Ngọ' && (maTham || maDong || maDon),
    [...needs(['Kình dương'],m), ...(maTham ? needs(['Tham lang'],m) : maDong ? [...needs(dongAm,m),...plusGood()] : needs(dongAm,opposite))],
    {pdfPage:maDon ? 271 : 270,
      condition:maTham ? 'Tham Lang và Kình Dương đồng cung Mệnh Ngọ, can năm Bính hoặc Mậu.' : maDong ?
        'Thiên Đồng, Thái Âm và Kình Dương đồng cung Mệnh Ngọ, năm Bính Tuất; có ít nhất một cát tinh trong tam phương tứ chính.' :
        'Kình Dương đơn thủ Mệnh Ngọ vô chính diệu; có Đồng Âm ở đối cung Tý.',
      extraEvidence:maDon ? 'Mệnh Ngọ vô chính diệu' : `Năm sinh: ${canChi}`,
      note:'Ba nhánh tại PDF 270–271 có cách luận khác nhau. Nhánh đơn thủ được kiểm tra thêm đối cung theo PDF 48.'});
  const phongLuu = any(m,['Đà la','Hỏa tinh']);
  add('phong-luu-thai-truong', branch==='Dần',
    [...needs(['Tham lang'],m),...(phongLuu.length ? needs(phongLuu,m) : needs(['Kình dương','Thiên hình'],four))],
    {condition:phongLuu.length ? 'Tham Lang thủ Mệnh Dần đồng cung Đà La hoặc Hỏa Tinh.' :
      'Biến cách: Tham Lang thủ Mệnh Dần, có cả Kình Dương và Thiên Hình ở tam phương tứ chính.'});
  const tham = position('Tham lang');
  add('tham-xuong-tham-khuc', tham,
    [...needs(['Tham lang'],[tham]),...needs(VAN,around(tham))],
    {condition:`Tham Lang ở ${tham?.cung}; Văn Xương và Văn Khúc ở tam phương tứ chính của chính cung đó.`,
      note:'PDF 409 cho phép bất kỳ cung nào có Tham Lang, không lấy cố định tam phương tứ chính Mệnh.'});
  add('loc-van-cung-menh',at(m,'Lộc tồn') && all(four,['Văn xương','Văn khúc']),
    [...needs(['Lộc tồn'],m),...needs(['Văn xương','Văn khúc'],four)],
    {condition:'Lộc Tồn thủ Mệnh; Văn Xương và Văn Khúc ở tam phương tứ chính Mệnh.',note:'Chỉ xét vị trí các sao; chưa khẳng định không có sao xấu như sách yêu cầu khi luận mức độ.'});
  const cuCoGood = any(m,['Văn xương','Tả phù','Hữu bật','Lộc tồn','Hóa khoa','Hóa quyền','Hóa lộc']);
  const isMale = norm(gender) === 'nam';
  add('cu-co-dong-lam',branch==='Mão' && isMale && yes(['Ất','Bính','Tân'],year) && all(m,['Cự môn','Thiên cơ']) && cuCoGood.length>0,
    [...needs(['Cự môn','Thiên cơ'],m),...needs(cuCoGood.slice(0,1),m)],
    {condition:'Nam; năm Ất, Bính hoặc Tân; Mệnh Mão đồng cung Cự Môn, Thiên Cơ và ít nhất một cát tinh trong nhóm đã kiểm tra.',extraEvidence:`Giới tính: ${gender}; can năm sinh: ${year}`,
      note:'Theo định nghĩa tại PDF 152. Không tự đổi Văn Phúc thành Văn Khúc hoặc thêm can Kỷ theo đoạn khác ở PDF 451. Điều kiện nam theo lời sách, không phải đánh giá về giới.'});
  add('kim-du-phu-ngu-gia',at(m,'Tử vi') && sunMoon,
    [...needs(['Tử vi'],m),...needs(['Thái dương','Thái âm'],adjacent)],
    {condition:'Tử Vi thủ Mệnh; Thái Dương và Thái Âm ở hai cung kề, mỗi sao một bên.',note:'Sách lưu ý cách an sao thông thường không thể có Nhật Nguyệt đồng thời kẹp Tử Vi; chỉ nhận diện cấu trúc nếu dữ liệu thực sự có.'});
  add('kinh-duong-luc-si',all(m,['Kình dương','Lực sĩ']),
    needs(['Kình dương','Lực sĩ'],m),
    {condition:'Kình Dương và Lực Sĩ cùng thủ Mệnh.'});
  add('hinh-tu-giap-an',yes(['Tý','Ngọ'],branch) && all(m,['Liêm trinh','Thiên tướng','Kình dương']),
    needs(['Liêm trinh','Thiên tướng','Kình dương'],m),
    {condition:'Liêm Trinh, Thiên Tướng và Kình Dương đồng cung Mệnh tại Tý hoặc Ngọ.',note:'Chỉ xác nhận tổ hợp bản mệnh. Sách còn yêu cầu điều kiện Lưu Niên khi luận sự việc; không dự đoán sự kiện.'});
  const liemThanhLoc = branch==='Mùi' && norm(year)==='giáp' && all(m,['Liêm trinh','Hóa lộc']);
  const liemThanhTon = yes(['Dần','Thân'],branch) && all(m,['Liêm trinh','Lộc tồn']);
  add('liem-trinh-thanh-bach',liemThanhLoc || liemThanhTon,
    needs(liemThanhLoc?['Liêm trinh','Hóa lộc']:['Liêm trinh','Lộc tồn'],m),
    {condition:liemThanhLoc?'Liêm Trinh và Hóa Lộc đồng cung Mệnh Mùi, năm Giáp.':'Liêm Trinh và Lộc Tồn đồng cung Mệnh Dần hoặc Thân.',extraEvidence:liemThanhLoc?`Can năm sinh: ${year}`:'',note:'Đối chiếu hẹp nhánh Lộc Tồn đồng cung; chưa kết luận toàn bộ gia giảm.'});
  add('thien-phu-trieu-vien',branch==='Tuất' && none(four,LUC_SAT) && good.length>0,
    [...needs(['Thiên phủ','Liêm trinh'],m),...plusGood()],
    {condition:'Thiên Phủ và Liêm Trinh đồng cung Mệnh Tuất; có ít nhất một cát tinh nhóm sách nêu và không có lục sát ở tam phương tứ chính.'});
  add('nhat-sinh-co-ban',yes(['Mão','Dậu'],branch) && at(m,'Phá quân'),
    needs(['Phá quân'],m),
    {condition:'Phá Quân thủ Mệnh tại Mão hoặc Dậu.',note:'Tên cách theo sách; chỉ đối chiếu vị trí sao, không suy diễn hoàn cảnh sống.'});
  const lucSat = any(four,LUC_SAT);
  add('cuc-cu-mao-dau',yes(['Mão','Dậu'],branch) && all(m,['Tử vi','Tham lang']) && lucSat.length>0,
    [...needs(['Tử vi','Tham lang'],m),...needs(lucSat,four)],
    {condition:'Tử Vi và Tham Lang đồng cung Mệnh Mão hoặc Dậu; có ít nhất một sao trong lục sát ở tam phương tứ chính.',
      note:'Gia sát theo PDF 101, 105–106, kể cả bộ Không Kiếp theo giờ. Chưa tự luận gia giảm.'});
  // PDF 703, 716 không giới hạn cung. Có thể có một Lộc gặp Kỵ và Lộc kia
  // gặp Không Kiếp: ghi căn cứ cho từng cung, không ghép sao ở hai cung khác nhau.
  const gapPha = [];
  const khongKiep = [ctx.khongTheoSach,'Địa kiếp'];
  for (const p of ctx.raw) {
    const tai = any([p],twoLoc);
    if (!tai.length) continue;
    const pha = any([p],['Hóa kỵ']);
    if (all([p],khongKiep)) pha.push(...khongKiep);
    if (pha.length) gapPha.push(...needs([...tai,...pha],[p]));
  }
  add('loc-phung-xung-pha', gapPha.length, gapPha, {
    condition:'Lộc Tồn hoặc Hóa Lộc đồng cung Hóa Kỵ hoặc đồng cung cả Không và Kiếp. Không lấy sao chỉ hội chiếu.',
    note:'Theo PDF 703, 716. Trong bộ Không Kiếp theo giờ, Thiên Không của sách (PDF 27) là Địa Không trên bàn có cả hai sao Không.'});
  const vanSat=any(four,[...SAT_KY,'Thiên hình']);
  add('van-tinh-that-vi',yes(['Dần','Ngọ','Tuất'],branch) && all(m,['Văn xương','Văn khúc']) && vanSat.length>0,
    [...needs(['Văn xương','Văn khúc'],m),...needs(vanSat,four)],
    {condition:'Văn Xương và Văn Khúc đồng cung Mệnh Dần, Ngọ hoặc Tuất; có ít nhất một sát/kỵ tinh trong nhóm được xét tại tam phương tứ chính.',note:'Vị trí hãm theo mục PDF 619; không suy đoán việc thi cử hay cuộc sống.'});

  const vu = position('Vũ khúc');
  add('nhat-nguyet-giap-tai', vu && (vu===menh || vu===palace('Tài bạch')) && flank(...NHAT_NGUYET,vu),
    [...needs(['Vũ khúc'],[vu]), ...needs(NHAT_NGUYET,sides(vu))],
    {pdfPage:vu===menh ? 233 : 258, condition:`Vũ Khúc ở ${vu?.cung}; Thái Dương và Thái Âm ở hai cung kề, mỗi sao một bên.`});
  add('cu-co-dau', branch==='Dậu' && all(m,['Cự môn','Thiên cơ','Hóa kỵ']),
    needs(['Cự môn','Thiên cơ','Hóa kỵ'],m),
    {condition:'Cự Môn, Thiên Cơ và Hóa Kỵ đồng cung Mệnh tại Dậu.',note:'Chỉ xác nhận tổ hợp; sách có nhiều trường hợp gia giảm, không suy kết luận về tính cách hay số phận.'});
  add('thach-trung', yes(['Tý','Ngọ'],branch) && yes(['Tân','Quý'],year) && at(m,'Cự môn') && good.length>0,
    [...needs(['Cự môn'],m),...plusGood()],
    {condition:'Cự Môn thủ Mệnh tại Tý hoặc Ngọ; năm Tân hoặc Quý; có ít nhất một cát tinh trong nhóm sách nêu ở tam phương tứ chính.',
      quote:'Tý Ngọ Cự Môn, thạch trung ẩn ngọc',note:'Chỉ xét nhánh Tân/Quý được nêu là nhập cách; chưa luận các năm khác.',extraEvidence:`Can năm sinh: ${year}`});
  const thamVu = ['Tham lang','Vũ khúc'];
  const dongThu = yes(['Sửu','Mùi'],branch) && than === menh;
  const phanThu = yes(['Thìn','Tuất'],branch) && than===opposite[0] && split(thanMenh,...thamVu);
  add('tham-vu', (dongThu || phanThu) && good.length,
    [...needs(thamVu,thanMenh), ...plusGood()],
    {condition:(dongThu ? 'Mệnh và Thân cùng ở Sửu hoặc Mùi, Vũ Khúc và Tham Lang đồng thủ.' :
      'Tham Lang và Vũ Khúc chia nhau thủ Mệnh, Thân ở Thìn và Tuất.') + ' Có thêm cát tinh ở tam phương tứ chính Mệnh.',
      extraEvidence:than ? `Thân cư ${placeName(than)}` : '', quote:'Tham Vũ mộ trung cư, tam thập tài phát phúc'});
  const noBoc = palace('Nô bộc','Bộc dịch','Giao hữu');
  for (const [star,id] of [['Hỏa tinh','hoa-tham'],['Linh tinh','linh-tham']]) {
    if (star==='Hỏa tinh' && all([noBoc],['Tham lang',star])) {
      add(id,true,needs(['Tham lang',star],[noBoc]), {
        name:'Hỏa Tham đồng cung', pdfPage:440, condition:'Tham Lang và Hỏa Tinh cùng ở cung Nô Bộc (Bộc Dịch).',
        note:'Nhánh riêng của cung Nô Bộc. Không dùng để kết luận Hỏa Tham thủ Mệnh hoặc áp câu phú ở PDF 409.'});
      continue;
    }
    add(id,at(m,'Tham lang') && at(tamHop,star), [...needs(['Tham lang'],m),...needs([star],tamHop)],
      {condition:`Tham Lang thủ Mệnh; ${star} ở Mệnh hoặc hai cung tam hợp Mệnh.`,note:'Chỉ xét đồng cung/tam hợp; chưa xếp mức độ hoặc xét các sao gia giảm.'});
  }
  const sat = ['Thất sát'];
  add('sat-trieu', yes(['Thân','Ngọ'],branch) && at(m,'Thất sát') && good.length>0,
    [...needs(sat,m),...plusGood()],
    {condition:'Thất Sát thủ Mệnh tại Thân hoặc Ngọ; có ít nhất một cát tinh trong nhóm sách nêu ở tam phương tứ chính.',
      quote:'Thất Sát triều đấu, tước lộc vinh xương',quotePage:550});
  add('sat-nguong', yes(['Dần','Tý'],branch) && at(m,'Thất sát') && good.length>0,
    [...needs(sat,m),...plusGood()],
    {condition:'Thất Sát thủ Mệnh tại Dần hoặc Tý; có ít nhất một cát tinh trong nhóm sách nêu ở tam phương tứ chính.'});
  const liemSat = branch==='Mùi' && all(m,['Liêm trinh','Thất sát']);
  add('hung-tuc', liemSat || (branch==='Ngọ' && primary('Thất sát')),
    needs(liemSat ? ['Liêm trinh','Thất sát'] : sat,m),
    {condition:liemSat ? 'Liêm Trinh và Thất Sát đồng cung Mệnh tại Mùi.' : 'Thất Sát là chính tinh duy nhất thủ Mệnh tại Ngọ.',
      quote:liemSat ? 'Liêm Trinh Thất Sát, phản vi tích phú chi nhân' : '',
      note:'PDF 550 loại Tý và Sửu; không áp dụng câu phú về Liêm Sát cho Thất Sát độc tọa.'});
}

// PDF 618–619: ở nhánh đồng thủ Mệnh, cả Mệnh và Thân thuộc Sửu/Mùi,
// không buộc chúng trùng nhau (Xương Khúc chỉ đồng cung giờ Mão hoặc Dậu).
function vanDongMenh({branch, than, branchOf, m, all}) {
  return yes(['Sửu','Mùi'],branch) && yes(['Sửu','Mùi'],branchOf(than)) && all(m,VAN);
}

// Điều kiện của câu phú độc lập với các cách cục, kể cả khi có cùng tên.
function matchSayings(ctx, say) {
  const {raw, menh, m, branch, four, opposite, than, at, all, any, year, canChi, good, plusGood} = ctx;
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
  say('phu-liem-xuong','Liêm Trinh gặp Văn Xương',302,
    yes(['Dần','Thân'],branch) && at(m,'Liêm trinh') && all(opposite,['Văn xương','Văn khúc']),
    [...needs(['Liêm trinh'],m),...needs(['Văn xương','Văn khúc'],opposite)],
    'Liêm Trinh tại Mệnh Dần hoặc Thân; Văn Xương và Văn Khúc ở đối cung.',
    'Liêm Trinh ngộ Văn Xương, hảo lễ lạc',
    'Đối chiếu hẹp trường hợp hai Văn tinh ở đối cung; sách dùng từ củng chiếu.');
  say('phu-luong-ngo','Thiên Lương tại Ngọ',514,
    branch==='Ngọ' && at(m,'Thiên lương') && at(opposite,'Thái dương') && good.length>0,
    [...needs(['Thiên lương'],m),...needs(['Thái dương'],opposite),...plusGood()],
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
    branch==='Ngọ' && norm(canChi)==='bính tuất' && all(m,['Tham lang','Kình dương']),
    needs(['Tham lang','Kình dương'],m),
    'Tham Lang và Kình Dương đồng cung Mệnh tại Ngọ; năm sinh Bính Tuất.',
    'Tham Lang Kình Dương cư Ngọ vị, Bính Tuất sinh niên trấn biên cương',
    'Chỉ xét đúng năm ghi trong câu; tác giả cũng nêu các quan điểm khác và cảnh báo cần xét sát tinh.',`Năm sinh: ${canChi}`);
  const maKhong = any(m,['Địa không','Địa kiếp']);
  const triet = menh.triet === true;
  say('phu-ma-khong','Thiên Mã gặp Không Kiếp hoặc Triệt',727, at(m,'Thiên mã') && (maKhong.length>0 || triet),
    [...needs(['Thiên mã'],m),...needs(maKhong,m)],
    'Thiên Mã thủ Mệnh cùng Địa Không hoặc Địa Kiếp, hoặc cung Mệnh có Triệt.',
    'Mã ngộ Không Vong, chung thân bôn tẩu',
    'Theo giải thích tại PDF 727; không đồng nhất Tuần với Triệt. Chỉ xét đồng cung, không suy diễn sự kiện.', triet ? `Triệt · ${menh.cung} (${menh.dia_chi})` : '');
  const otherGood = good.filter(x => !yes(['Văn xương','Văn khúc'],x));
  say('phu-xuong-khuc','Văn Xương Văn Khúc',619,
    vanDongMenh(ctx) && otherGood.length>0,
    [...needs(['Văn xương','Văn khúc'],m),...needs(otherGood.slice(0,1),four)],
    'Mệnh và Thân đều thuộc Sửu/Mùi, Xương Khúc đồng cung Mệnh, có thêm cát tinh trong tam phương tứ chính.',
    'Văn Xương Văn Khúc, vi nhân đa học đa năng',
    'Chỉ xét nhánh đồng thủ Mệnh trong mục Văn Quế Văn Hóa.', than ? `Thân cư ${placeName(than)}` : '');
  say('phu-phu-cung-xuong','Tả Phù củng Văn Xương',619,
    at(m,'Văn xương') && at(opposite,'Tả phù'), [...needs(['Văn xương'],m),...needs(['Tả phù'],opposite)],
    'Văn Xương thủ Mệnh, Tả Phù ở đối cung.', 'Phù tinh củng mệnh tối kham ngôn',
    'Chỉ trích vế đầu; củng chiếu được đối chiếu theo nghĩa đối cung trong sách.');
  const tai = raw.filter(p => norm(p.cung)==='tài bạch');
  say('phu-co-nguyet-tai','Cơ Nguyệt đồng cung Tài Bạch',180,
    tai.length===1 && all(tai,['Thiên cơ','Thái âm','Lộc tồn','Hóa lộc']),
    needs(['Thiên cơ','Thái âm','Lộc tồn','Hóa lộc'],tai),
    'Thiên Cơ, Thái Âm, Lộc Tồn và Hóa Lộc cùng ở cung Tài Bạch.',
    'Thiên Cơ Thái Âm đồng cư Tài Bạch, khiến Lộc Tồn Hóa Lộc, vi tài phú chi quan',
    'Cách hiểu hẹp là bốn sao cùng cung Tài; từ “khiến” trong sách cần đối chiếu thêm.');
}
