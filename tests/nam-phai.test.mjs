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

// Các bàn rút gọn dưới đây cô lập từng điều kiện, kể cả một số cấu trúc
// chỉ có thể dựng nhân tạo. tests/engine.test.mjs kiểm tra khả năng an thực sự.
const mains = new Set(['Tử vi','Thiên cơ','Thái dương','Vũ khúc','Thiên đồng','Liêm trinh',
  'Thiên phủ','Thái âm','Tham lang','Cự môn','Thiên tướng','Thiên lương','Thất sát','Phá quân']);
function board(branch, stars, {can, gio, than, triet, tuan, tuyet, han}={}) {
  const c = chart(branch,can);
  c.birth = {gio_sinh:gio};
  for (const p of c.palaces) {
    p.than_cu = p.dia_chi===than;
    p.tuan = p.dia_chi===tuan;
    p.triet = p.dia_chi===triet;
    if (p.dia_chi===tuyet) p.trang_sinh = 'Tuyệt';
    for (const name of stars[p.dia_chi] || []) add(c,p.dia_chi,name,mains.has(name));
  }
  if (han) {
    c.chart = {viewing:{year:2026}};
    c.han = han;
  }
  return c;
}

const numbered = [
  ['bach-quan-trieu-cung',103,'Ngọ',{Ngọ:['Tử vi','Thiên mã'],Dần:['Tả phù','Hữu bật','Lộc tồn'],Tuất:['Văn xương','Văn khúc'],Tý:['Thiên khôi','Thiên việt']}],
  ['tai-da-co-quan',103,'Dần',{Dần:['Tử vi','Lộc tồn'],Tuất:['Thiên mã']}],
  ['vo-dao-chi-quan',103,'Sửu',{Sửu:['Tử vi'],Mùi:['Hỏa tinh','Đà la'],Dậu:['Linh tinh','Kình dương']}],
  ['quan-than-sang-hoi',104,'Dần',{Dần:['Tử vi','Thiên phủ'],Ngọ:['Thiên tướng','Tả phù','Văn xương'],Thân:['Hữu bật','Văn khúc']}],
  ['tu-phu-trieu-vien',104,'Dần',{Dần:['Vũ khúc','Thiên tướng','Lộc tồn'],Ngọ:['Tử vi'],Tuất:['Thiên phủ']}],
  ['cuc-huong-ly-minh',105,'Ngọ',{Ngọ:['Tử vi']}],
  ['de-ngo-hung-do',107,'Tý',{Tý:['Tử vi'],Thìn:['Linh tinh']}],
  ['nhat-chieu-loi-mon',195,'Mão',{Mão:['Thái dương','Thiên lương','Lộc tồn']},{gio:'Thìn',can:'Ất'}],
  ['nhat-nguyet-phan-boi',195,'Sửu',{Thìn:['Thái âm'],Tuất:['Thái dương']}],
  ['nhat-nguyet-chieu-bich',195,'Thìn',{Thìn:['Phá quân','Tả phù'],Mùi:['Thái dương','Thái âm'],Thân:['Hóa khoa']}],
  ['dan-tri-qua-tri',196,'Dậu',{Tỵ:['Thái dương'],Dậu:['Thái âm']}],
  ['linh-xuong-da-vu',234,'Thìn',{Thìn:['Vũ khúc'],Tý:['Linh tinh','Văn xương'],Tuất:['Đà la']},{can:'Nhâm'}],
  ['liem-trinh-van-vu',302,'Dần',{Dần:['Liêm trinh'],Thân:['Văn xương','Văn khúc']}],
  ['quyen-tinh-trieu-vien',302,'Mùi',{Mùi:['Liêm trinh']}],
  ['sat-cung-liem-trinh',302,'Mão',{Mão:['Thất sát'],Hợi:['Liêm trinh'],Dậu:['Thiên hình']}],
  ['liem-trinh-lo-thuong',303,'Sửu',{Sửu:['Thất sát','Liêm trinh'],Mùi:['Hóa kị']}],
  ['sinh-bat-phung-thoi',303,'Tỵ',{Tỵ:['Liêm trinh']},{tuan:'Tỵ'}],
  ['phu-tuong-trieu-vien',342,'Dần',{Ngọ:['Thiên phủ','Thiên khôi'],Tuất:['Thiên tướng']}],
  ['thien-luong-cung-nguyet',373,'Mão',{Mão:['Thái âm'],Mùi:['Thiên lương'],Dậu:['Thiên hình']}],
  ['nguyet-lang-thien-mon',373,'Hợi',{Hợi:['Thái âm'],Mão:['Lộc tồn']},{gio:'Tý'}],
  ['quan-tu-tai-da',409,'Tý',{Tý:['Tham lang','Thiên hình','Hỏa tinh'],Ngọ:['Văn xương']}],
  ['phiem-thuy-dao-hoa',410,'Tý',{Tý:['Tham lang','Thiên hình'],Thìn:['Hóa kỵ','Hỏa tinh']}],
  ['cu-phung-tu-sat',448,'Sửu',{Sửu:['Cự môn'],Mùi:['Đà la']},{than:'Mùi'}],
  ['ky-am',448,'Tý',{Mùi:['Cự môn','Hóa kị']},{can:'Đinh'}],
  ['loc-ma-boi-an',485,'Dần',{Dần:['Thiên tướng','Thiên mã','Lộc tồn']}],
  ['van-luong-chan-ky',513,'Mão',{Mão:['Thiên lương','Văn khúc'],Mùi:['Hữu bật']}],
  ['sat-cu-tuyet-dia',550,'Hợi',{Hợi:['Thất sát','Hỏa tinh'],Mão:['Kình dương']},{tuyet:'Hợi'}],
  ['hao-cu-loc-vi',585,'Tý',{Thìn:['Phá quân']}],
  ['van-tinh-ngo-giap',619,'Tỵ',{Tỵ:['Văn xương'],Thìn:['Địa không'],Ngọ:['Địa kiếp']}],
  ['khoa-tinh-ham',620,'Dần',{Tuất:['Thiên việt','Địa không','Hóa kỵ']}],
  ['thien-at-cung-menh',655,'Sửu',{Sửu:['Tử vi','Thiên việt'],Mùi:['Thiên khôi'],Tỵ:['Hữu bật']}],
  ['quyen-sat-hoa-loc',665,'Tuất',{Tuất:['Đà la'],Dần:['Thiên việt']}],
  ['duong-da-diep-tinh',665,'Ngọ',{Ngọ:['Kình dương'],Thìn:['Đà la']},{can:'Mậu',than:'Thìn',han:{luu_nien:{cung_nam_dia_chi:'Ngọ'}}}],
  ['duong-da-giap-ky',666,'Tý',{Tý:['Hóa kỵ','Lộc tồn'],Hợi:['Đà la'],Sửu:['Kình dương']}],
  ['loc-suy-ma-khon',703,'Dần',{Tỵ:['Lộc tồn','Thiên mã','Địa không','Địa kiếp']},{triet:'Tỵ',han:{tieu_van:{dia_chi:'Tỵ'}}}],
  ['loc-phung-luong-sat',716,'Dần',{Tỵ:['Hóa lộc','Địa không','Địa kiếp']},{tuan:'Tỵ'}],
  ['loc-cu-no-boc',717,'Tý',{Tý:['Tử vi'],Tỵ:['Lộc tồn','Hóa quyền','Hóa lộc','Hữu bật']}],
  ['thien-ma-lac-khong-vong',725,'Thìn',{Thân:['Thiên mã']},{tuan:'Thân'}],
  ['quyen-loc-tuan-phung',733,'Hợi',{Mùi:['Hóa quyền'],Mão:['Hóa lộc']}],
  ['khoa-tinh-phung-pha',755,'Tý',{Tý:['Hóa khoa'],Ngọ:['Kình dương']}],
];
const extra = [
  ['nhat-nguyet-dong-lam',48,'Sửu',{Mùi:['Thái dương','Thái âm'],Tỵ:['Lộc tồn']}],
  ['xuong-khuc-dong-cung',49,'Mùi',{Mão:['Thái dương'],Hợi:['Thái âm'],Mùi:['Văn xương','Văn khúc']},{gio:'Mão'}],
  ['cu-nhat-cung-chieu',51,'Thân',{Dần:['Thiên đồng','Thiên lương'],Thìn:['Thái dương'],Tý:['Cự môn']}],
  ['tu-phu-giap-menh',51,'Dần',{Sửu:['Tử vi'],Mão:['Thiên phủ']}],
  ['sat-pha-lang',101,'Sửu',{Sửu:['Phá quân'],Tỵ:['Tham lang'],Dậu:['Thất sát']}],
  ['van-ly-vo-van',205,'Mão',{Mão:['Thái dương','Thiên lương'],Dậu:['Địa không']}],
  ['nhat-nguyet-tuong-chieu',206,'Thìn',{Thìn:['Thái dương'],Tuất:['Thái âm']}],
  ['nhat-nguyet-tang-huy',206,'Tuất',{Tuất:['Thái dương'],Thìn:['Thái âm'],Ngọ:['Cự môn']}],
  ['nhat-nguyet-tat-ach',223,'Ngọ',{Sửu:['Thái dương','Thái âm']}],
  ['nhat-nguyet-giap-menh',233,'Mùi',{Mùi:['Vũ khúc','Tham lang','Tả phù'],Ngọ:['Thái dương'],Thân:['Thái âm']}],
  ['quan-than-khanh-hoi',344,'Dần',{Dần:['Tử vi','Thiên phủ','Thiên việt'],Thân:['Hữu bật','Văn xương'],Tuất:['Vũ khúc'],Ngọ:['Thiên tướng','Tả phù','Văn khúc','Thiên khôi']}],
  ['nguyet-chieu-han-dam',372,'Tuất',{Tuất:['Thái âm']}],
  ['hinh-ky-giap-an',484,'Tỵ',{Dậu:['Thiên tướng'],Thân:['Hóa kỵ'],Tuất:['Kình dương']},{than:'Dậu'}],
  ['ta-huu-dong-cung',641,'Mão',{Mùi:['Tả phù','Hữu bật','Thiên việt']},{than:'Mùi'}],
  ['phu-bat-giap-menh',641,'Sửu',{Tý:['Tả phù'],Dần:['Hữu bật']}],
  ['khoi-viet-giap-menh',654,'Thìn',{Mão:['Thiên khôi'],Tỵ:['Thiên việt']}],
  ['bach-ho-tang-mon',672,'Mão',{Tý:['Kình dương','Bạch hổ']}],
  ['menh-ly-phung-khong',702,'Ngọ',{Ngọ:['Địa không']}],
  ['menh-ly-phung-kiep',709,'Ngọ',{Ngọ:['Địa kiếp']}],
  ['thien-loc-trieu-vien',715,'Mão',{Mão:['Lộc tồn']},{can:'Ất'}],
  ['pha-nhan',781,'Mùi',{Ngọ:['Thiên hình','Kình dương']}],
  ['phuc-tho',804,'Dần',{Dần:['Phong cáo'],Ngọ:['Thiên khôi','Tả phù'],Tuất:['Hữu bật','Thiên việt']}],
  ['phu-liem',881,'Dần',{Dần:['Liêm trinh'],Ngọ:['Thiên phủ']}],
  ['nhat-minh-nhat-am',929,'Mão',{Sửu:['Thái dương','Thái âm']}],
  ['bat-trach-mon',930,'Dần',{Tý:['Hóa quyền','Hóa lộc','Thiên hỉ']}],
  ['duong-da-giap-khong',937,'Tý',{Hợi:['Đà la'],Sửu:['Kình dương']}],
];

for (const [group, cases] of [['40 cách trong mục đánh số',numbered], ['26 cách ngoài mục đánh số',extra]]) {
  test(`${group}: đủ chứng cứ đúng trang, bỏ từng sao bắt buộc thì không khớp`, () => {
    for (const [id,page,branch,stars,opts] of cases) {
      const c=board(branch,stars,opts);
      c.palaces.reverse(); // Không ngầm dựa vào thứ tự cung trong mảng.
      const it=has(c,id);
      assert.ok(it,`thiếu ${id}`);
      assert.equal(it.pdfPage,page,id);
      assert.equal(it.printedPage,page-10,id);
      assert.ok(it.condition && it.note && it.name,id);
      assert.equal(it.evidence.length,Object.values(stars).flat().length,id);
      for (const p of c.palaces) for (const list of [p.chinh_tinh,p.phu_tinh]) {
        for (let i=0;i<list.length;i++) {
          const [star]=list.splice(i,1);
          assert.ok(it.evidence.includes(`${star.ten} · ${p.cung} (${p.dia_chi})`),id);
          assert.equal(has(c,id),undefined,`${id} thiếu ${star.ten} vẫn khớp`);
          list.splice(i,0,star);
        }
      }
    }
  });
}

test('Cự Cơ đồng lâm dùng giới tính của birth, không cần trường tự tạo ở summary', () => {
  const c=board('Mão',{Mão:['Cự môn','Thiên cơ','Lộc tồn']});
  c.birth.gioi_tinh='Nam';
  assert.match(has(c,'cu-co-dong-lam').extraEvidence,/Nam/);
  c.summary.gioi_tinh='Nam'; c.birth.gioi_tinh='Nữ';
  assert.equal(has(c,'cu-co-dong-lam'),undefined);
  delete c.birth.gioi_tinh; delete c.summary.gioi_tinh;
  assert.equal(has(c,'cu-co-dong-lam'),undefined);
});

test('Đồng Âm ở Điền phải có cát tinh và cát Hóa tại Điền, cát tinh ở Mệnh–Tài–Quan', () => {
  const c=board('Dậu',{Tý:['Thiên đồng','Thái âm','Thiên khôi'],Thìn:['Hóa khoa']});
  assert.equal(has(c,'nguyet-sinh-thuong-hai'),undefined);
  add(c,'Sửu','Hữu bật');
  const it=has(c,'nguyet-sinh-thuong-hai');
  assert.match(it.condition,/Điền Trạch/);
  assert.equal(it.evidence.length,5);
  c.palaces.find(p=>p.dia_chi==='Thìn').phu_tinh=[];
  add(c,'Dậu','Hóa khoa');
  assert.equal(has(c,'nguyet-sinh-thuong-hai'),undefined,'không mượn cát Hóa bên Mệnh cho Điền');
});

test('Dùng đúng cung làm tâm khi xét ngoài Mệnh và không gán phú thủ Mệnh cho cung khác', () => {
  const a=board('Dần',{Tuất:['Vũ khúc'],Dậu:['Thái dương'],Hợi:['Thái âm']});
  assert.equal(has(a,'nhat-nguyet-giap-tai').pdfPage,258);
  const b=board('Dần',{Hợi:['Tham lang'],Mão:['Văn khúc'],Tỵ:['Văn xương']});
  assert.match(has(b,'tham-xuong-tham-khuc').condition,/Tử tức/);
  const c=board('Dần',{Mùi:['Tham lang','Hỏa tinh']});
  assert.equal(has(c,'hoa-tham').pdfPage,440);
  assert.equal(saying(c,'phu-tham-hoa'),undefined);
  const d=board('Thìn',{Tuất:['Thiên cơ','Thiên lương'],Tý:['Tả phù']});
  assert.equal(has(d,'co-luong').pdfPage,156);
  add(d,'Thìn','Thất sát',true);
  assert.equal(has(d,'co-luong'),undefined);
  const e=board('Dần',{Ngọ:['Thiên tướng'],Tỵ:['Hóa lộc'],Mùi:['Thiên lương']},{than:'Ngọ'});
  assert.equal(has(e,'tai-am-giap-an').pdfPage,483);
  assert.match(has(e,'tai-am-giap-an').extraEvidence,/Thân cư Quan lộc/);
});

test('Điều kiện loại trừ khác với dấu hiệu phá cách; không làm mất tổ hợp hoặc tính đôi', () => {
  const a=board('Dần',{Dần:['Liêm trinh'],Ngọ:['Thiên phủ','Tả phù'],Tuất:['Thiên tướng']});
  assert.equal(has(a,'phu-tuong-trieu-vien').breaking,undefined);
  add(a,'Thân','Hoá kị');
  const data=matchNamPhai(a).items.filter(it=>it.id==='phu-tuong-trieu-vien');
  assert.equal(data.length,1);
  assert.deepEqual(data[0].breaking,{page:342,evidence:['Hoá kị · Thiên di (Thân)']});
  assert.ok(data[0].evidence.every(line=>!line.startsWith('Hoá kị')));
  const html=renderCach(a);
  assert.match(html,/Dấu hiệu phá cách/);
  assert.match(html,/Phủ Tướng triều viên<\/h3>\s*<div class="cach-tags"><span class="cach-tag">Cách cục · Nam phái/);
  assert.doesNotMatch(renderCach(a,'phu'),/Phủ Tướng triều viên/);
  const b=board('Ngọ',{Ngọ:['Tử vi'],Tý:['Linh tinh']});
  assert.equal(has(b,'cuc-huong-ly-minh'),undefined);
  assert.equal(has(b,'vo-dao-chi-quan'),undefined);
  assert.ok(has(b,'de-ngo-hung-do'));
  const c=board('Mùi',{Mùi:['Liêm trinh','Thất sát','Địa kiếp'],Hợi:['Lộc tồn']});
  assert.equal(has(c,'sat-cung-liem-trinh'),undefined);
  assert.ok(has(c,'liem-trinh-lo-thuong'));
  const d=board('Mùi',{Mão:['Thái dương'],Hợi:['Thái âm'],Mùi:['Kình dương']});
  assert.deepEqual(has(d,'minh-chau').breaking,{page:49,evidence:['Kình dương · Mệnh (Mùi)']});
});

test('Phân biệt Không an theo giờ với Thiên Không theo năm và Không Vong', () => {
  const c=board('Thìn',{Thìn:['Lộc tồn','Thiên không','Địa kiếp'],Tỵ:['Địa không']});
  assert.equal(has(c,'loc-phung-xung-pha'),undefined);
  assert.equal(has(c,'menh-ly-phung-khong'),undefined);
  assert.ok(has(c,'menh-ly-phung-kiep'));
  c.palaces.find(p=>p.dia_chi==='Tỵ').phu_tinh=[]; add(c,'Thìn','Địa không');
  assert.ok(has(c,'loc-phung-xung-pha').evidence.includes('Địa không · Mệnh (Thìn)'));
  assert.equal(has(c,'menh-ly-phung-kiep'),undefined);
  assert.equal(has(c,'loc-phung-luong-sat'),undefined);
  c.palaces.find(p=>p.cung==='Mệnh').tuan=true;
  assert.match(has(c,'loc-phung-luong-sat').extraEvidence,/Tuần/);
  const d=board('Dần',{Dần:['Liêm trinh','Thiên không','Địa không']});
  assert.equal(has(d,'sinh-bat-phung-thoi'),undefined);
});

test('Thiếu hoặc mâu thuẫn giờ sinh, giờ giáp ngày đêm không được suy từ giờ xem', () => {
  const c=board('Mão',{Mão:['Thái dương','Thiên lương','Lộc tồn']});
  c.chart={viewing:{hour:7}};
  assert.equal(has(c,'nhat-chieu-loi-mon'),undefined);
  c.birth.gio_sinh_so=7;
  assert.match(has(c,'nhat-chieu-loi-mon').extraEvidence,/Ngọ/);
  c.birth.gio_sinh='Tý';
  assert.equal(has(c,'nhat-chieu-loi-mon'),undefined);
  const d=board('Hợi',{Hợi:['Thái âm'],Mão:['Văn xương']});
  for (const h of [4,7,10]) {
    d.birth.gio_sinh_so=h;
    assert.equal(has(d,'nguyet-lang-thien-mon'),undefined);
  }
  d.birth.gio_sinh_so=12;
  add(d,'Tỵ','Hỏa tinh');
  assert.equal(has(d,'nguyet-lang-thien-mon').breaking,undefined,'không lấy sát tinh bên Di làm phá cách ở Mệnh');
  add(d,'Hợi','Linh tinh');
  assert.deepEqual(has(d,'nguyet-lang-thien-mon').breaking,{page:373,evidence:['Linh tinh · Mệnh (Hợi)']});
});

test('Trạng thái của chính tinh và vòng Tràng Sinh không bị thay bởi tên sao phụ', () => {
  const a=board('Tý',{Tý:['Tử vi','Thiên khôi','Văn khúc'],Ngọ:['Thiên việt']});
  a.palaces[0].chinh_tinh[0].dac_tinh='M'; // Tử Vi tại Tý bình theo PDF 103.
  assert.equal(has(a,'thien-at-cung-menh'),undefined);
  const b=board('Dần',{Dần:['Thất sát','Tuyệt','Hỏa tinh'],Ngọ:['Kình dương']});
  assert.equal(has(b,'sat-cu-tuyet-dia'),undefined);
  const c=board('Thân',{Thân:['Thiên tướng','Thiên mã'],Tý:['Lộc tồn']});
  assert.equal(has(c,'loc-ma-boi-an'),undefined,'không thay đồng cung bằng hội chiếu');
  const d=board('Tý',{Tý:['Phá quân','Lộc tồn']},{can:'Mậu'});
  assert.equal(has(d,'anh-tinh-nhap-mieu'),undefined);
  delete d.summary.can_chi_nam;
  assert.equal(has(d,'anh-tinh-nhap-mieu'),undefined);
});

test('Các nhánh hạn cần đúng lớp, năm xem và vị trí; không chuyển sang sao bản mệnh', () => {
  const c=board('Ngọ',{Ngọ:['Kình dương'],Thìn:['Đà la']},{can:'Bính',than:'Thìn'});
  assert.equal(has(c,'duong-da-diep-tinh'),undefined);
  c.chart={viewing:{year:2026}};
  c.han={luu_nien:{cung_nam_dia_chi:'Mùi'}};
  assert.equal(has(c,'duong-da-diep-tinh'),undefined);
  c.han.luu_nien.cung_nam_dia_chi='Ngọ';
  assert.match(renderCach(c),/Hạn 2026 \(Bính Ngọ\)/);
  c.chart.viewing.year=2027; c.han.luu_nien.cung_nam_dia_chi='Mùi';
  assert.equal(has(c,'duong-da-diep-tinh'),undefined);
  const d=board('Dần',{Tỵ:['Lộc tồn','Thiên mã','Địa không','Địa kiếp','Hóa kỵ']},{han:{dai_van:{dia_chi:'Dần'}}});
  assert.equal(has(d,'loc-suy-ma-khon'),undefined);
  d.han.dai_van.dia_chi='Tỵ';
  assert.match(has(d,'loc-suy-ma-khon').limitation,/lưu tinh/);
});

test('Không nhầm thế tam hợp, thế giáp, vô chính diệu hoặc bản ghi trùng sao', () => {
  for (const stars of [{Sửu:['Tham lang','Phá quân'],Tỵ:['Thất sát']},
    {Sửu:['Tham lang'],Tỵ:['Phá quân'],Mùi:['Thất sát']},
    {Sửu:['Tham lang'],Tỵ:['Phá quân'],Dậu:['Thất sát'],Mùi:['Thất sát']}]) {
    assert.equal(has(board('Sửu',stars),'sat-pha-lang'),undefined);
  }
  assert.equal(has(board('Dần',{Mão:['Tử vi','Thiên phủ']}),'tu-phu-giap-menh'),undefined);
  assert.equal(has(board('Dần',{Sửu:['Tử vi'],Mão:['Thiên phủ'],Dần:['Thất sát']}),'tu-phu-giap-menh'),undefined);
  const dupe=board('Ngọ',{Ngọ:['Tử vi'],Mùi:['Đà la'],Dậu:['Đà la']});
  assert.equal(has(dupe,'cuc-huong-ly-minh'),undefined,'không chứng minh vắng sát tinh bằng sao lỗi');
});

test('Không cộng nhiều lần khi có nhánh giáp ấn ở cả Thân và Thiên Di', () => {
  const di=board('Mão',{Dậu:['Thiên tướng'],Thân:['Hóa kỵ'],Tuất:['Kình dương']});
  assert.equal(has(di,'hinh-ky-giap-an').pdfPage,505);
  di.palaces.find(p=>p.dia_chi==='Dậu').than_cu=true;
  assert.equal(matchNamPhai(di).items.filter(x=>x.id==='hinh-ky-giap-an').length,1);
  const phu=board('Hợi',{Dậu:['Thiên tướng'],Thân:['Hóa kỵ'],Tuất:['Kình dương']});
  assert.equal(has(phu,'hinh-ky-giap-an').pdfPage,501);
  const phuMau=board('Sửu',{Dần:['Thiên tướng'],Sửu:['Hóa lộc'],Mão:['Thiên lương']});
  assert.equal(has(phuMau,'tai-am-giap-an'),undefined,'Phụ Mẫu còn phải có Vũ Khúc');
  add(phuMau,'Dần','Vũ khúc',true);
  assert.equal(has(phuMau,'tai-am-giap-an').pdfPage,267);
  const nu=board('Ngọ',{Thìn:['Tử vi','Thiên tướng'],Mão:['Hóa lộc'],Tỵ:['Thiên lương']});
  assert.equal(has(nu,'tai-am-giap-an'),undefined);
  nu.birth.gioi_tinh='Nữ';
  assert.equal(has(nu,'tai-am-giap-an').pdfPage,132);
  assert.equal(has(nu,'tai-am-giap-an').evidence.length,4);
});

test('Dị bản chỉ xét khi có căn cứ đúng nhánh, giữ riêng điều kiện của câu phú', () => {
  const cu=board('Thân',{Thân:['Cự môn','Thái dương'],Tý:['Hữu bật']});
  assert.match(has(cu,'cu-nhat').note,/thứ cách/);
  assert.doesNotMatch(renderCach(cu,'phu'),/quan phong tam đại/);
  const vu=board('Thìn',{Thìn:['Tham lang','Lộc tồn'],Tuất:['Vũ khúc']});
  assert.equal(has(vu,'tham-vu'),undefined);
  vu.palaces.find(p=>p.dia_chi==='Tuất').than_cu=true;
  assert.ok(has(vu,'tham-vu'));
  const van=board('Mùi',{Mùi:['Văn xương','Văn khúc','Tả phù']},{than:'Sửu',gio:'Mão'});
  assert.ok(has(van,'van-que-van-hoa'));
  assert.match(saying(van,'phu-xuong-khuc').extraEvidence,/Thiên di/);
  const vanDoi=board('Sửu',{Mùi:['Văn xương','Văn khúc','Tả phù']},{than:'Mùi',gio:'Mão'});
  assert.ok(has(vanDoi,'van-que-van-hoa'));
  assert.equal(saying(vanDoi,'phu-xuong-khuc'),undefined);
  const ma=board('Ngọ',{Ngọ:['Kình dương'],Tý:['Thiên đồng','Thái âm']},{can:'Bính'});
  assert.equal(has(ma,'ma-dau-doi-tien').pdfPage,271);
  assert.equal(saying(ma,'phu-ma-dau'),undefined);
  const loc=board('Tý',{Tý:['Tử vi'],Tỵ:['Lộc tồn','Hóa quyền','Hóa khoa']});
  assert.equal(has(loc,'loc-cu-no-boc').pdfPage,750);
  add(loc,'Tý','Thiên khôi');
  assert.equal(has(loc,'loc-cu-no-boc'),undefined);
});
