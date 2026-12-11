import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchNamPhai } from '../web/js/nam-phai.js';
import { renderCach } from '../web/js/render.js';

const CHI=['Tý','Sửu','Dần','Mão','Thìn','Tỵ','Ngọ','Mùi','Thân','Dậu','Tuất','Hợi'];
function chart(menh, year='Ất') {
  const names=['Mệnh','Phụ mẫu','Phúc đức','Điền trạch','Quan lộc','Nô bộc','Thiên di','Tật ách','Tài bạch','Tử tức','Phu thê','Huynh đệ'];
  const base=CHI.indexOf(menh);
  return {summary:{can_chi_nam:`${year} Tý`}, palaces:CHI.map((b,i)=>({dia_chi:b,cung:names[(i-base+12)%12], chinh_tinh:[],phu_tinh:[],than_cu:false})),cach_cuc:{items:[]}};
}
function add(c, chi, star, primary=false) { c.palaces.find(p=>p.dia_chi===chi)[primary?'chinh_tinh':'phu_tinh'].push({ten:star}); }
function atMenh(c, ...stars){for(const s of stars) add(c, c.palaces.find(p=>p.cung==='Mệnh').dia_chi,s);}
const has=(c,id)=>matchNamPhai(c).items.find(i=>i.id===id);

test('Mệnh–Tài–Quan và tam phương tứ chính: không nhầm xung chiếu với tam hợp', () => {
  const c=chart('Tý'); add(c,'Tý','Thiên cơ'); add(c,'Thìn','Thái âm'); add(c,'Thân','Thiên đồng'); add(c,'Ngọ','Thiên lương');
  assert.equal(has(c,'co-nguyet'),undefined);
  c.palaces.find(p=>p.dia_chi==='Ngọ').phu_tinh=[]; add(c,'Thân','Thiên lương');
  assert.ok(has(c,'co-nguyet')); assert.match(has(c,'co-nguyet').quote,/Cơ, Nguyệt/);
  add(c,'Ngọ','Hóa lộc'); add(c,'Thìn','Hóa quyền'); add(c,'Tý','Hóa khoa'); add(c,'Thân','Lộc tồn');
  assert.ok(has(c,'tam-ky')); assert.ok(has(c,'song-loc'));
  c.palaces.find(p=>p.dia_chi==='Ngọ').phu_tinh=[]; add(c,'Sửu','Hóa lộc');
  assert.equal(has(c,'tam-ky'),undefined); assert.equal(has(c,'song-loc'),undefined);
});

test('từng cách đối chiếu, đủ điều kiện thì khớp, thiếu sao bắt buộc thì không', () => {
  const fixtures=[
    ['tu-phu','Dần','Tử vi','Thiên phủ','Văn xương'],
    ['co-luong','Thìn','Thiên cơ','Thiên lương','Văn xương'],
    ['cu-nhat','Dần','Cự môn','Thái dương','Văn xương'],
    ['cu-co-dau','Dậu','Cự môn','Thiên cơ','Hóa kỵ'],
    ['duong-luong-xuong-loc','Mão','Thái dương','Thiên lương','Văn xương','Lộc tồn'],
    ['hung-tuc','Mùi','Liêm trinh','Thất sát'],
    ['sat-trieu','Ngọ','Thất sát','Lộc tồn'],
    ['sat-nguong','Tý','Thất sát','Lộc tồn'],
    ['thach-trung','Ngọ','Cự môn','Lộc tồn'],
    ['tham-vu','Sửu','Vũ khúc','Tham lang','Lộc tồn'],
  ];
  for(const [id,branch,...stars] of fixtures) {
    const c=chart(branch,id==='thach-trung'?'Tân':'Ất'); atMenh(c,...stars);
    if(id==='tham-vu') c.palaces.find(p=>p.cung==='Mệnh').than_cu=true;
    assert.ok(has(c,id),id);
    const m=c.palaces.find(p=>p.cung==='Mệnh'); m.phu_tinh.shift();
    assert.equal(has(c,id),undefined,`${id} thiếu sao bắt buộc`);
  }
});

test('Can năm, chi và hai sao kẹp hai bên phải khớp đúng', () => {
  const c=chart('Sửu','Ất'); add(c,'Tỵ','Thái dương'); add(c,'Dậu','Thái âm');
  assert.ok(has(c,'nhat-nguyet-binh-minh')); c.summary.can_chi_nam='Giáp Tý'; assert.equal(has(c,'nhat-nguyet-binh-minh'),undefined);
  const d=chart('Mùi'); add(d,'Mão','Thái dương'); add(d,'Hợi','Thái âm'); assert.ok(has(d,'minh-chau'));
  const e=chart('Sửu'); atMenh(e,'Vũ khúc'); add(e,'Tý','Thái dương'); add(e,'Dần','Thái âm'); assert.ok(has(e,'nhat-nguyet-giap-tai'));
  e.palaces.find(p=>p.dia_chi==='Dần').phu_tinh=[]; add(e,'Tý','Thái âm'); assert.equal(has(e,'nhat-nguyet-giap-tai'),undefined);
});

test('Hỏa/Linh Tham chỉ khớp đồng cung hoặc tam hợp, không lấy đối cung', () => {
  const c=chart('Tý'); atMenh(c,'Tham lang'); add(c,'Ngọ','Hỏa tinh'); add(c,'Thìn','Linh tinh');
  assert.equal(has(c,'hoa-tham'),undefined); assert.ok(has(c,'linh-tham'));
  add(c,'Thân','Hỏa tinh'); assert.equal(has(c,'hoa-tham'),undefined,'sao lặp nhiều cung phải từ chối');
  c.palaces.find(p=>p.dia_chi==='Ngọ').phu_tinh=[]; assert.ok(has(c,'hoa-tham'));
});

test('Kim xán yêu cầu Thái Dương là chính tinh duy nhất và đủ cát tinh', () => {
  const c=chart('Ngọ'); add(c,'Ngọ','Thái dương',true); add(c,'Dần','Văn xương'); assert.ok(has(c,'nhat-ngo'));
  add(c,'Ngọ','Cự môn',true); assert.equal(has(c,'nhat-ngo'),undefined);
});

test('thiếu dữ liệu không bị coi là không có cách; từng kết quả có nguồn và căn cứ', () => {
  assert.match(matchNamPhai({palaces:[]}).error,/Thiếu/);
  const c=chart('Tý'); atMenh(c,'Hóa lộc','Lộc tồn','Hóa quyền','Hóa khoa');
  const items=matchNamPhai(c).items;
  assert.ok(items.length>=2); assert.ok(items.every(x=>x.pdfPage && x.condition && x.evidence.length && x.note));
  assert.ok(items.every(x=>x.printedPage===x.pdfPage-10));
  const duplicate=chart('Tý'); duplicate.palaces[1].dia_chi='Tý'; assert.match(matchNamPhai(duplicate).error,/Thiếu/);
});

test('giao diện tách cách mới, câu phú và bộ cũ; escape thông tin lá số', () => {
  const c=chart('Mùi'); atMenh(c,'Liêm trinh','Thất sát');
  c.palaces.find(p=>p.cung==='Mệnh').dia_chi='Mùi';
  c.palaces.find(p=>p.cung==='Mệnh').phu_tinh[0].ten='Liêm trinh';
  const html=renderCach(c); assert.match(html,/Hùng túc triều viên/); assert.match(html,/PDF 550/); assert.match(html,/đã lập trình/);
  assert.match(renderCach(c,'phu'),/Liêm Trinh Thất Sát/);
  const legacy=renderCach(c,'cu'); assert.match(legacy,/chưa đối chiếu/); assert.doesNotMatch(legacy,/Điều kiện:<\/b>/);
});

const saying = (c,id) => matchNamPhai(c).sayings.find(x=>x.id===id);
test('các câu phú độc lập chỉ khớp khi đủ sao, cung và điều kiện nêu trong nguồn', () => {
  const specs = [
    ['phu-co-luong-thin-tuat','Thìn',['Thiên cơ','Thiên lương']],
    ['phu-co-luong-hoi','Tý',['Thiên cơ','Thiên lương','Tả phù','Hữu bật','Văn xương','Văn khúc']],
    ['phu-co-am-dan-than','Dần',['Thiên cơ','Thái âm']],
    ['phu-co-cu-mao-dau','Mão',['Thiên cơ','Cự môn']],
    ['phu-tu-pha-nam','Sửu',['Tử vi','Phá quân']],
    ['phu-tham-hoa','Thìn',['Tham lang','Hỏa tinh']],
    ['phu-tham-linh','Thìn',['Tham lang','Linh tinh']],
    ['phu-quyen-loc','Tý',['Hóa quyền','Hóa lộc']],
    ['phu-loc-ma','Tý',['Thiên mã','Lộc tồn']],
    ['phu-ma-dau','Ngọ',['Tham lang','Kình dương']],
    ['phu-ma-khong','Tý',['Thiên mã','Địa không']],
  ];
  for (const [id, branch, stars] of specs) {
    const c = chart(branch,id==='phu-ma-dau' ? 'Bính':'Giáp');
    if (id==='phu-ma-dau') c.summary.can_chi_nam='Bính Tuất';
    atMenh(c,...stars);
    const found=saying(c,id); assert.ok(found,id);
    assert.ok(found.evidence.length >= stars.length, `${id}: thiếu căn cứ`);
    assert.ok(found.quote && found.pdfPage && found.condition && found.note);
    c.palaces.find(p=>p.cung==='Mệnh').phu_tinh.shift();
    assert.equal(saying(c,id),undefined,`${id}: thiếu sao mà vẫn khớp`);
  }
});

test('câu phú tôn trọng các điều kiện nâng cao và không nhận Tuần thay Triệt', () => {
  const co=chart('Tý'); atMenh(co,'Thiên cơ','Thiên lương'); assert.equal(saying(co,'phu-co-luong-thin-tuat'),undefined);
  const linh=chart('Tý'); atMenh(linh,'Tham lang','Linh tinh'); assert.equal(saying(linh,'phu-tham-linh'),undefined);
  const p=chart('Ngọ','Bính'); p.summary.can_chi_nam='Bính Dần'; atMenh(p,'Tham lang','Kình dương'); assert.equal(saying(p,'phu-ma-dau'),undefined);
  const ma=chart('Tý'); atMenh(ma,'Thiên mã'); const m=ma.palaces.find(p=>p.cung==='Mệnh');
  m.tuan=true; m.triet=false; assert.equal(saying(ma,'phu-ma-khong'),undefined);
  m.triet=true; assert.match(saying(ma,'phu-ma-khong').extraEvidence,/Triệt/);
  const x=chart('Sửu'); const menh=x.palaces.find(p=>p.cung==='Mệnh'); menh.than_cu=true; atMenh(x,'Văn xương','Văn khúc');
  assert.equal(saying(x,'phu-xuong-khuc'),undefined,'hai sao Văn không tự thay cho cát tinh bổ sung');
  add(x,'Tỵ','Lộc tồn'); assert.ok(saying(x,'phu-xuong-khuc'));
});

test('câu phú kiểm tra cả cung Tài Bạch và đối cung; không đánh đồng tam hợp', () => {
  const c=chart('Dần'); atMenh(c,'Liêm trinh'); add(c,'Thân','Văn xương'); add(c,'Thân','Văn khúc');
  assert.ok(saying(c,'phu-liem-xuong')); c.palaces.find(p=>p.dia_chi==='Thân').phu_tinh=[];
  add(c,'Ngọ','Văn xương'); add(c,'Ngọ','Văn khúc'); assert.equal(saying(c,'phu-liem-xuong'),undefined);
  const q=chart('Ngọ'); atMenh(q,'Thiên lương'); add(q,'Tý','Thái dương'); add(q,'Dần','Lộc tồn'); assert.ok(saying(q,'phu-luong-ngo'));
  const tai=chart('Tý'); for(const name of ['Thiên cơ','Thái âm','Lộc tồn','Hóa lộc']) add(tai,'Thân',name);
  assert.ok(saying(tai,'phu-co-nguyet-tai'));
  tai.palaces.find(p=>p.dia_chi==='Thân').phu_tinh.pop(); assert.equal(saying(tai,'phu-co-nguyet-tai'),undefined);
  const phu=chart('Tý'); atMenh(phu,'Văn xương'); add(phu,'Ngọ','Tả phù'); assert.ok(saying(phu,'phu-phu-cung-xuong'));
});

test('các câu phú mới xuất hiện độc lập ngay cả khi không khớp cách cục đã liệt kê', () => {
  const c=chart('Thìn'); atMenh(c,'Thiên cơ','Thiên lương');
  const data=matchNamPhai(c); assert.ok(data.sayings.some(x=>x.id==='phu-co-luong-thin-tuat'));
  assert.equal(data.items.some(x=>x.id==='co-luong'),false,'cách yêu cầu cát tinh còn câu phú này không yêu cầu');
  assert.match(renderCach(c),/Thiên Cơ Thiên Lương đồng Thìn Tuất/);
  assert.match(renderCach(c,'phu'),/Thiên Cơ Thiên Lương đồng Thìn Tuất/);
  assert.match(renderCach(c,'phu'),/PDF 155/);
});

test('tên cung trong bằng chứng được escape và các câu phú được đếm riêng', () => {
  const c=chart('Tý'); atMenh(c,'Thiên cơ');
  for(const name of ['Thiên lương','Tả phù','Hữu bật','Văn xương','Văn khúc']) add(c,'Ngọ',name);
  c.palaces.find(p=>p.dia_chi==='Ngọ').cung='<img src=x onerror=alert(1)>';
  assert.ok(saying(c,'phu-co-luong-hoi'));
  const html=renderCach(c,'phu');
  assert.match(html,/&lt;img src=x onerror=alert\(1\)&gt;/); assert.doesNotMatch(html,/<img src=x/);
  assert.match(html,/1 câu phú thỏa điều kiện kiểm tra/);
});

test('các cách mới: sao kẹp phải nằm khác bên và củng chỉ ở đối cung', () => {
  const c=chart('Tý'); atMenh(c,'Lộc tồn','Văn xương'); add(c,'Hợi','Kình dương'); add(c,'Sửu','Đà la'); add(c,'Ngọ','Tả phù');
  assert.ok(has(c,'duong-da-giap')); assert.ok(has(c,'phu-cung-van-tinh'));
  c.palaces.find(p=>p.dia_chi==='Sửu').phu_tinh=[]; add(c,'Hợi','Đà la');
  assert.equal(has(c,'duong-da-giap'),undefined);
  c.palaces.find(p=>p.dia_chi==='Ngọ').phu_tinh=[]; add(c,'Thìn','Tả phù');
  assert.equal(has(c,'phu-cung-van-tinh'),undefined);
  const d=chart('Tý'); add(d,'Hợi','Lộc tồn'); add(d,'Sửu','Hóa lộc'); assert.ok(has(d,'song-loc-giap'));
  d.palaces.find(p=>p.dia_chi==='Sửu').phu_tinh=[]; add(d,'Hợi','Hóa lộc'); assert.equal(has(d,'song-loc-giap'),undefined);
});

test('Phá Quân: kiểm tra cung, sao phụ và bằng chứng', () => {
  const c=chart('Tý'); atMenh(c,'Phá quân','Văn khúc'); assert.ok(has(c,'pha-am-dieu'));
  assert.equal(has(c,'anh-tinh-nhap-mieu'),undefined); add(c,'Thìn','Hóa quyền');
  assert.ok(has(c,'anh-tinh-nhap-mieu')); assert.equal(has(c,'anh-tinh-nhap-mieu').pdfPage,584);
  const d=chart('Dần'); atMenh(d,'Phá quân','Văn khúc','Lộc tồn');
  assert.equal(has(d,'pha-am-dieu'),undefined); assert.equal(has(d,'anh-tinh-nhap-mieu'),undefined);
});


test('14 quy tắc mới có điều kiện cần, chứng cứ và trang sách', () => {
  // Mỗi fixture đặt đúng một nhánh; lần lượt bỏ từng sao để kiểm tra điều kiện bắt buộc.
  const cases=[
    ['loc-ma-giao-tri','Tý',[['Ngọ','Thiên mã'],['Thìn','Lộc tồn']]],
    ['minh-loc-am-loc','Tý',[['Tý','Lộc tồn'],['Sửu','Hóa lộc']]],
    ['loc-hop-uyen-uong','Tý',[['Tý','Lộc tồn'],['Ngọ','Hóa lộc']],'Giáp','Ngọ'],
    ['tai-loc-giap-ma','Tý',[['Tý','Thiên mã'],['Hợi','Vũ khúc'],['Sửu','Hóa lộc']]],
    ['tai-am-giap-an','Tý',[['Tý','Thiên phủ'],['Hợi','Thiên lương'],['Sửu','Vũ khúc']]],
    ['tai-an-toa-ma','Dần',[['Dần','Vũ khúc'],['Dần','Thiên tướng'],['Dần','Thiên mã'],['Ngọ','Lộc tồn']]],
    ['tai-vi-tu-thu','Tý',[['Tý','Liêm trinh'],['Tý','Vũ khúc']]],
    ['tuong-tinh-dac-dia','Thìn',[['Thìn','Vũ khúc'],['Tý','Lộc tồn']]],
    ['phu-bat-cung-chu','Tý',[['Tý','Tử vi'],['Ngọ','Tả phù'],['Ngọ','Hữu bật']]],
    ['tho-tinh-nhap-mieu','Ngọ',[['Ngọ','Thiên lương'],['Tý','Thái dương'],['Dần','Lộc tồn']]],
    ['van-que-van-hoa','Sửu',[['Mùi','Văn xương'],['Mùi','Văn khúc'],['Tỵ','Lộc tồn']]],
    ['hoa-tinh-phan-quy','Tuất',[['Tuất','Thiên đồng']],'Đinh'],
    ['chung-thuy-trieu-dong','Mão',[['Mão','Phá quân'],['Mão','Văn xương'],['Mão','Văn khúc']]],
    ['luong-trung-hoa-cai','Tý',[['Tý','Lộc tồn'],['Tý','Hóa lộc'],['Tý','Địa không'],['Tý','Địa kiếp']]],
  ];
  for(const [id,branch,stars,year='Giáp',than] of cases) {
    const c=chart(branch,year); for(const [chi,name] of stars) add(c,chi,name);
    if(than) c.palaces.find(p=>p.dia_chi===than).than_cu=true;
    const found=has(c,id); assert.ok(found,`thiếu ${id}`);
    assert.ok(found.condition && found.note && found.pdfPage && found.evidence.length>=stars.length,`thiếu thông tin ${id}`);
    for(const [chi,name] of stars) {
      const pal=c.palaces.find(p=>p.dia_chi===chi); const i=pal.phu_tinh.findIndex(s=>s.ten===name);
      const [removed]=pal.phu_tinh.splice(i,1); assert.equal(has(c,id),undefined,`${id}: thiếu ${name} vẫn khớp`);
      pal.phu_tinh.splice(i,0,removed);
    }
  }
});

test('phân biệt cung kẹp, lục hợp, năm sinh, nguồn Thân và sao trùng cung', () => {
  const a=chart('Tý'); atMenh(a,'Thiên mã'); add(a,'Sửu','Vũ khúc'); add(a,'Sửu','Hóa lộc');
  assert.equal(has(a,'tai-loc-giap-ma'),undefined);
  const b=chart('Tý'); atMenh(b,'Lộc tồn'); add(b,'Ngọ','Hóa lộc'); assert.equal(has(b,'minh-loc-am-loc'),undefined);
  const c=chart('Tý'); add(c,'Ngọ','Lộc tồn'); add(c,'Ngọ','Hóa lộc');
  c.palaces.find(p=>p.dia_chi==='Ngọ').than_cu=true; assert.equal(has(c,'loc-hop-uyen-uong'),undefined);
  const d=chart('Tuất','Bính'); atMenh(d,'Thiên đồng'); assert.equal(has(d,'hoa-tinh-phan-quy'),undefined);
  const e=chart('Thìn','Tân'); atMenh(e,'Cự môn'); assert.ok(has(e,'hoa-tinh-phan-quy'));
  e.summary.can_chi_nam='Giáp Tý'; assert.equal(has(e,'hoa-tinh-phan-quy'),undefined);
  const f=chart('Sửu'); const m=f.palaces.find(p=>p.cung==='Mệnh'); m.than_cu=true;
  atMenh(f,'Văn xương','Văn khúc'); add(f,'Tỵ','Lộc tồn'); assert.ok(has(f,'van-que-van-hoa'));
  m.than_cu=false; assert.equal(has(f,'van-que-van-hoa'),undefined);
  const g=chart('Tý'); atMenh(g,'Thiên phủ'); add(g,'Hợi','Thiên lương'); add(g,'Sửu','Hóa lộc');
  assert.ok(has(g,'tai-am-giap-an')); add(g,'Ngọ','Hóa lộc'); assert.equal(has(g,'tai-am-giap-an'),undefined);
});

test('kết quả cách mới hiện điều kiện, bằng chứng và cảnh báo giới hạn trên giao diện', () => {
  const c=chart('Tý'); atMenh(c,'Thiên mã'); add(c,'Hợi','Vũ khúc'); add(c,'Sửu','Hóa lộc');
  const html=renderCach(c);
  assert.match(html,/Tài Lộc giáp Mã/); assert.match(html,/PDF 724/);
  assert.match(html,/Thiên mã · Mệnh \(Tý\)/); assert.match(html,/Vũ khúc/);
  assert.match(html,/không xác nhận đã đủ toàn bộ điều kiện nhập cách hay phá cách/);
});

test('19 cách đối chiếu mới đều cần sao bắt buộc và hiển thị đúng nguồn', () => {
  const cases=[
    ['giap-de-dang-dung','Tý',[['Tý','Hóa khoa'],['Thìn','Hóa quyền']],753],
    ['khoa-danh-hoi-loc','Tý',[['Tý','Hóa khoa'],['Thìn','Hóa lộc']],754],
    ['khoa-minh-loc-am','Tý',[['Tý','Hóa khoa'],['Sửu','Lộc tồn']],754],
    ['khoa-quyen-loc-giap','Tý',[['Tý','Hóa khoa'],['Hợi','Hóa quyền'],['Sửu','Hóa lộc']],734],
    ['nguyet-sinh-thuong-hai','Tý',[['Tý','Thiên đồng'],['Tý','Thái âm'],['Ngọ','Lộc tồn']],270],
    ['ma-dau-doi-tien','Ngọ',[['Ngọ','Tham lang'],['Ngọ','Kình dương']],270,'Bính'],
    ['phong-luu-thai-truong','Dần',[['Dần','Tham lang'],['Dần','Đà la']],410],
    ['tham-xuong-tham-khuc','Tý',[['Tý','Tham lang'],['Ngọ','Văn xương'],['Thìn','Văn khúc']],409],
    ['loc-van-cung-menh','Tý',[['Tý','Lộc tồn'],['Ngọ','Văn xương'],['Thìn','Văn khúc']],620],
    ['cu-co-dong-lam','Mão',[['Mão','Cự môn'],['Mão','Thiên cơ'],['Mão','Tả phù']],152,'Ất','Nam'],
    ['kim-du-phu-ngu-gia','Tý',[['Tý','Tử vi'],['Hợi','Thái dương'],['Sửu','Thái âm']],105],
    ['kinh-duong-luc-si','Tý',[['Tý','Kình dương'],['Tý','Lực sĩ']],666],
    ['hinh-tu-giap-an','Tý',[['Tý','Liêm trinh'],['Tý','Thiên tướng'],['Tý','Kình dương']],303],
    ['liem-trinh-thanh-bach','Dần',[['Dần','Liêm trinh'],['Dần','Lộc tồn']],304],
    ['thien-phu-trieu-vien','Tuất',[['Tuất','Thiên phủ'],['Tuất','Liêm trinh'],['Dần','Lộc tồn']],304],
    ['nhat-sinh-co-ban','Mão',[['Mão','Phá quân']],584],
    ['cuc-cu-mao-dau','Mão',[['Mão','Tử vi'],['Mão','Tham lang'],['Dậu','Hỏa tinh']],105],
    ['loc-phung-xung-pha','Tý',[['Tý','Lộc tồn'],['Tý','Hóa kỵ']],716],
    ['van-tinh-that-vi','Dần',[['Dần','Văn xương'],['Dần','Văn khúc'],['Ngọ','Thiên hình']],619],
  ];
  assert.equal(cases.length,19);
  for(const [id,branch,stars,page,year='Giáp',gender] of cases) {
    const c=chart(branch,year); c.summary.gioi_tinh=gender;
    for(const [chi,name] of stars) add(c,chi,name);
    const found=has(c,id); assert.ok(found,id); assert.equal(found.pdfPage,page,id);
    assert.ok(found.condition && found.note && found.evidence.length>=stars.length,id);
    for(const [chi,name] of stars) {
      const list=c.palaces.find(p=>p.dia_chi===chi).phu_tinh, i=list.findIndex(s=>s.ten===name);
      const [removed]=list.splice(i,1); assert.equal(has(c,id),undefined,`${id}: thiếu ${name}`); list.splice(i,0,removed);
    }
  }
});

test('cách mới phân biệt hai bên giáp, tam hợp, lục hợp, can năm và giới tính', () => {
  const a=chart('Tý'); atMenh(a,'Hóa khoa'); add(a,'Ngọ','Hóa quyền'); assert.equal(has(a,'giap-de-dang-dung'),undefined);
  add(a,'Sửu','Hóa lộc'); assert.equal(has(a,'khoa-quyen-loc-giap'),undefined);
  a.palaces.find(p=>p.dia_chi==='Ngọ').phu_tinh=[]; add(a,'Hợi','Hóa quyền'); assert.ok(has(a,'khoa-quyen-loc-giap'));
  const b=chart('Tý'); atMenh(b,'Hóa khoa'); add(b,'Ngọ','Lộc tồn'); assert.equal(has(b,'khoa-minh-loc-am'),undefined);
  const c=chart('Mão','Ất'); c.summary.gioi_tinh='Nữ'; atMenh(c,'Cự môn','Thiên cơ','Tả phù'); assert.equal(has(c,'cu-co-dong-lam'),undefined);
  c.summary.gioi_tinh='Nam'; assert.ok(has(c,'cu-co-dong-lam')); c.summary.can_chi_nam='Giáp Tý'; assert.equal(has(c,'cu-co-dong-lam'),undefined);
  const d=chart('Ngọ','Bính'); d.summary.can_chi_nam='Bính Tuất'; atMenh(d,'Thiên đồng','Thái âm','Kình dương','Lộc tồn'); assert.ok(has(d,'ma-dau-doi-tien'));
  d.summary.can_chi_nam='Bính Dần'; assert.equal(has(d,'ma-dau-doi-tien'),undefined);
  const e=chart('Mùi','Giáp'); atMenh(e,'Liêm trinh','Hóa lộc'); assert.ok(has(e,'liem-trinh-thanh-bach'));
  e.summary.can_chi_nam='Ất Tý'; assert.equal(has(e,'liem-trinh-thanh-bach'),undefined);
  const f=chart('Tý'); atMenh(f,'Lộc tồn','Thiên không','Địa kiếp'); assert.ok(has(f,'loc-phung-xung-pha'));
  f.palaces.find(p=>p.dia_chi==='Tý').phu_tinh.pop(); assert.equal(has(f,'loc-phung-xung-pha'),undefined);
});
