// Các nhánh có chính tinh làm tâm. add kiểm tra *tất cả* sao bắt buộc trong
// needs, ngoài các ràng buộc về vị trí, Can, giờ, loại trừ... ở đối số thứ hai.
import {
  norm, yes, needs, placeName, khongVong, GOOD, LUC_CAT, CAT_HOA, TU_SAT, LUC_SAT, SAT_KY,
  VAN, TA_HUU, KHOI_VIET, NHAT_NGUYET,
} from './nam-phai-chart.js';

export function matchMainStars(c, add) {
  tuPhu(c, add);
  nhatNguyet(c, add);
  liemSat(c, add);
  giapAn(c, add);
  thamCu(c, add);
}

function tuPhu(c, add) {
  const {menh, m, branch, four, tamChieu, tamHop, opposite, sides, at, all, any, none, split, flank,
    good, plusGood, noMain, rank} = c;
  const locMa = ['Lộc tồn','Thiên mã'];
  const tu = needs(['Tử vi'],m);
  const sat = any(four,TU_SAT);
  add('bach-quan-trieu-cung', rank('Tử vi','M'), [...tu, ...needs([...LUC_CAT,...locMa],four)], {
    condition:'Tử Vi nhập miếu thủ Mệnh Sửu, Ngọ hoặc Mùi. Đủ sáu sao Tả, Hữu, Xương, Khúc, Khôi, Việt và Lộc Tồn, Thiên Mã tại tam phương tứ chính.',
    note:'Xét hẹp đủ lục cát tinh (PDF 101) và Lộc Mã, không coi chỉ một sao phụ tá là đủ.',
  });
  add('tai-da-co-quan', none(four,[...LUC_CAT,...TU_SAT]), [...tu,...needs(locMa,four)], {
    condition:'Tử Vi thủ Mệnh, Lộc Tồn và Thiên Mã hội, không có lục cát tinh hay tứ sát tại tam phương tứ chính.',
    note:'Theo cách đọc câu tại PDF 103 là có Lộc Mã gặp nhau. PDF 109, 114 còn có cách diễn giải khác.',
  });
  add('vo-dao-chi-quan', sat.length===4, [...tu,...needs(TU_SAT,four)], {
    condition:'Tử Vi thủ Mệnh, cả Kình Dương, Đà La, Hỏa Tinh và Linh Tinh đều ở tam phương tứ chính.',
    note:'Chỉ xét cụm “tứ sát cùng công chiếu” tại PDF 103, không suy luận phẩm chất cá nhân.',
  });
  add('de-ngo-hung-do', sat.length, [...tu,...needs(sat,four)], {
    condition:'Tử Vi thủ Mệnh, có ít nhất một sao trong tứ sát đồng cung hoặc hội chiếu.',
    note:'PDF 107 lặp tên Hỏa Tinh; dùng danh sách Kình, Đà, Hỏa, Linh ở PDF 101, 114. Tên cách không phải đánh giá con người.',
  });
  add('cuc-huong-ly-minh', branch==='Ngọ' && none(four,LUC_SAT), tu, {
    condition:'Tử Vi thủ Mệnh Ngọ, tam phương tứ chính không có lục sát. Không bắt buộc thêm cát tinh.',
    note:'Tên theo PDF 105, còn gọi Cực hướng ly minh.',
  });
  const thanTinh = ['Thiên phủ','Thiên tướng',...TA_HUU,...VAN];
  add('quan-than-sang-hoi', none(four,SAT_KY), [...tu,...needs(thanTinh,four)], {
    condition:'Tử Vi thủ Mệnh, hội đủ Phủ, Tướng, Tả, Hữu, Xương, Khúc; không có lục sát hoặc Hóa Kỵ ở tam phương tứ chính.',
    note:'Xét hẹp sáu sao được gọi là “Thần” ở PDF 104. Không dùng quy tắc Quân thần khánh hội thay cho mục này.',
  });
  add('quan-than-khanh-hoi', all(m,['Tử vi','Thiên phủ']),
    [...tu,...needs(['Thiên phủ'],m),...needs(['Thiên tướng','Vũ khúc',...LUC_CAT],four)], {
      condition:'Tử Vi và Thiên Phủ đồng thủ Mệnh, hội đủ Thiên Tướng, Vũ Khúc và lục cát tinh ở tam phương tứ chính.',
      note:'Chỉ xét đủ danh sách nêu trong đoạn Thiên Phủ nhập Mệnh, PDF 344.',
    });

  // PDF 104: ba dạng đầu có Tử Phủ tại hai cung tam hợp chiếu (có thể đồng
  // cung); dạng thứ tư bắt buộc Tử Vi ở đối cung, không nới ra cả tứ chính.
  const danThan = yes(['Dần','Thân'],branch);
  const tuPhu = danThan && (all(m,['Vũ khúc','Thiên tướng']) || at(m,'Liêm trinh')) ||
    yes(['Tý','Ngọ'],branch) && all(m,['Liêm trinh','Thiên tướng']);
  const tuDoi = yes(['Sửu','Mùi'],branch) && at(m,'Thiên tướng');
  const strong = rank('Tử vi','MV') && rank('Thiên phủ','MV');
  add('tu-phu-trieu-vien', (tuPhu || tuDoi) && strong && good.length,
    [...needs(any(m,['Vũ khúc','Thiên tướng','Liêm trinh']),m),...needs(['Thiên phủ'],tamChieu),
      ...needs(['Tử vi'],tuDoi ? opposite : tamChieu),...plusGood()], {
      condition:(tuDoi ? 'Thiên Tướng thủ Mệnh Sửu/Mùi, Thiên Phủ tam hợp, Tử Vi đối cung.' :
        'Mệnh có Vũ Tướng hoặc Liêm Trinh tại Dần/Thân, hoặc Liêm Tướng tại Tý/Ngọ; Tử Vi và Thiên Phủ ở Tài/Quan.') +
        ' Cả Tử Vi và Thiên Phủ phải miếu/vượng, có cát tinh gia hội.',
      note:'Tra vượng độ riêng từng sao theo PDF 102–103, 342 vì bảng tóm tắt và ví dụ ở PDF 104 không hoàn toàn thống nhất.',
    });
  const phuTuong = ['Thiên phủ','Thiên tướng'];
  const chia = split(tamChieu,...phuTuong);
  const phuMenh = yes(['Sửu','Mùi','Mão','Dậu','Tỵ','Hợi'],branch) && at(m,'Thiên phủ') && at([c.house(4)],'Thiên tướng');
  add('phu-tuong-trieu-vien', (chia || phuMenh) && good.length, [...needs(phuTuong,tamHop),...plusGood()], {
    condition:(chia ? 'Thiên Phủ, Thiên Tướng chia nhau hai cung Tài Bạch và Quan Lộc.' :
      'Thiên Phủ thủ Mệnh Sửu/Mùi, Mão/Dậu hoặc Tỵ/Hợi; Thiên Tướng ở Quan Lộc.') + ' Có cát tinh tại tam phương tứ chính Mệnh.',
    note:'Đối chiếu PDF 342–343. PDF 52 có quan điểm khác về Hỏa Tinh và Linh Tinh.',
  });
  add('tu-phu-giap-menh', danThan && noMain(menh) && flank('Tử vi','Thiên phủ'), needs(['Tử vi','Thiên phủ'],sides(menh)), {
    condition:'Mệnh Dần hoặc Thân vô chính diệu, Tử Vi và Thiên Phủ giáp hai bên, mỗi sao một cung.',
    note:'Chỉ đối chiếu thế giáp ở mục Mệnh vô chính diệu; chưa xét cát tinh và sát tinh xung phá.',
  });
  add('phu-liem', all(tamHop,['Thiên phủ','Liêm trinh']), needs(['Thiên phủ','Liêm trinh'],tamHop), {
    condition:'Thiên Phủ và Liêm Trinh cùng thuộc tam hợp Mệnh–Tài–Quan.',
    note:'Nhóm tam hợp theo đề mục PDF 880–881, không phải Thiên Phủ triều viên riêng tại Tuất; không suy nghề nghiệp.',
  });
}

function nhatNguyet(c, add) {
  const {raw, menh, m, branch, branchOf, four, tamChieu, opposite, palace, at, all, any, none,
    split, noMain, rank, good, plusGood, year, hour, khongTheoSach} = c;
  const sun = branchOf(c.position('Thái dương')), moon = branchOf(c.position('Thái âm'));
  const pair = needs(NHAT_NGUYET,raw);
  // Giờ sinh của engine là một canh hai tiếng, không phải thời điểm mặt trời mọc/lặn.
  const day = ['Thìn','Tỵ','Ngọ','Mùi','Thân'].includes(hour);
  const night = ['Tuất','Hợi','Tý','Sửu','Dần'].includes(hour);
  const hourNote = 'Quy ước hẹp theo giờ sinh: ngày Thìn–Thân, đêm Tuất–Dần. Không tự phân ngày đêm ở giờ Mão, Dậu.';
  const duongLuong = ['Thái dương','Thiên lương'];
  const cat = any(four,GOOD.filter(s=>!KHOI_VIET.includes(s)));
  const loiMon = day && branch==='Mão' && yes(['Kỷ','Ất','Nhâm','Tân'],year) && all(m,duongLuong) && cat.length;
  add('nhat-chieu-loi-mon', loiMon, [...needs(duongLuong,m),...needs(cat.slice(0,1),four)], {
    condition:'Sinh ban ngày, can Kỷ, Ất, Nhâm hoặc Tân. Dương Lương thủ Mệnh Mão, có Lộc Tồn, cát Hóa, Tả Hữu hoặc Xương Khúc gia hội.',
    extraEvidence:`Giờ sinh: ${hour} · Can năm sinh: ${year}`,
    note:`PDF 195 còn gọi Nhật xuất phù tang; PDF 191 lại dùng tên này cho Nhật tại Dần, không gộp hai vị trí. ${hourNote}`,
  });
  add('van-ly-vo-van', branch==='Mão', [...needs(duongLuong,m),...needs([khongTheoSach],opposite)], {
    condition:`Thái Dương và Thiên Lương thủ Mệnh Mão, có ${khongTheoSach} tại Dậu đối chiếu.`,
    note:'Xét thế sao ở PDF 205. Thiên Không an theo giờ (PDF 27, 701) là Địa Không trên bàn của app. Chưa kết luận Nhật chiếu lôi môn theo giờ sinh.',
  });
  add('nhat-nguyet-phan-boi', ['Mão','Thìn','Tỵ','Ngọ','Mùi'].includes(moon) && ['Thân','Dậu','Tuất','Hợi','Tý'].includes(sun), pair, {
    condition:'Thái Âm tại Mão, Thìn, Tỵ, Ngọ hoặc Mùi và Thái Dương tại Thân, Dậu, Tuất, Hợi hoặc Tý.',
    note:'Xét vị trí cả hai sao trên toàn bàn theo PDF 195, không bắt buộc một sao thủ Mệnh. PDF 198 không liệt kê Tý.',
  });
  const dien = palace('Điền trạch');
  const catHoa = any(four,CAT_HOA), catTinh = good.filter(s => !CAT_HOA.includes(s));
  add('nhat-nguyet-chieu-bich', yes(['Thìn','Tuất'],branch) && yes(['Sửu','Mùi'],branchOf(dien)) && catTinh.length && catHoa.length,
    [...needs(['Phá quân'],m),...needs(NHAT_NGUYET,[dien]),...needs([catTinh[0],catHoa[0]],four)], {
      condition:'Phá Quân thủ Mệnh Thìn/Tuất, Nhật Nguyệt cùng ở Điền Trạch Sửu/Mùi; có cả cát tinh và cát Hóa tại tam phương tứ chính Mệnh.',
      note:'Dùng điều kiện chặt của PDF 195, không nhận chỉ riêng hai sao ở Điền Trạch như mô tả tắt tại PDF 198.',
    });
  add('dan-tri-qua-tri', ['Thìn','Tỵ'].includes(sun) && ['Dậu','Tuất'].includes(moon) && [sun,moon].includes(branch), pair, {
    condition:'Thái Dương tại Thìn/Tỵ, Thái Âm tại Dậu/Tuất; hai sao đều vượng, một trong hai thủ Mệnh.',
    note:'Đọc thành hai nhánh thủ Mệnh, không yêu cầu hai sao đồng cung. PDF 373 dẫn lại dưới tên Đơn trì quế trì.',
  });
  add('nhat-nguyet-dong-lam', yes(['Sửu','Mùi'],branch) && noMain(menh) && good.length && none(four,LUC_SAT),
    [...needs(NHAT_NGUYET,opposite),...plusGood()], {
      condition:'Mệnh Sửu/Mùi vô chính diệu, Thái Dương và Thái Âm cùng ở đối cung; có cát tinh và không có lục sát tại tam phương tứ chính.',
    });
  const xuongKhuc = c.position('Văn xương');
  add('xuong-khuc-dong-cung', branch==='Mùi' && noMain(menh) && sun==='Mão' && moon==='Hợi' && ['Mão','Dậu'].includes(hour),
    [...pair,...needs(VAN,[xuongKhuc])], {
      condition:'Nhánh Minh châu xuất hải: Mệnh Mùi vô chính diệu, Nhật Mão Nguyệt Hợi; sinh giờ Mão hoặc Dậu, Xương Khúc đồng cung.',
      extraEvidence:`Giờ sinh: ${hour}`, note:'Chỉ xét trong ngữ cảnh Mệnh vô chính diệu tại PDF 49.',
    });
  const cuNhat = ['Cự môn','Thái dương'];
  const coAm = all(opposite,['Thiên cơ','Thái âm']);
  const doi = coAm ? ['Thiên cơ','Thái âm'] : ['Thiên đồng','Thiên lương'];
  add('cu-nhat-cung-chieu', yes(['Dần','Thân'],branch) && noMain(menh) && split(tamChieu,...cuNhat) && rank('Thái dương','MV'),
    [...needs(cuNhat,tamChieu),...needs(doi,opposite)], {
      pdfPage:coAm ? 50 : 51,
      condition:`Mệnh Dần/Thân vô chính diệu, ${doi.join(' và ')} ở đối cung; Cự Môn và Thái Dương chia nhau Tài, Quan, Thái Dương miếu/vượng.`,
      note:'Xét hai nhánh của Mệnh vô chính diệu ở PDF 50–51, không phải Cự Nhật đồng cung tại Mệnh.',
    });
  add('nhat-nguyet-tuong-chieu', branch==='Thìn' && sun==='Thìn' && moon==='Tuất', pair, {
    condition:'Thái Dương thủ Mệnh Thìn; Thái Âm ở đối cung Tuất.',
  });
  add('nhat-nguyet-tang-huy', [sun,moon].includes(branch) && sun==='Tuất' && moon==='Thìn', [...pair,...needs(['Cự môn'],four)], {
    condition:'Thái Dương tại Tuất, Thái Âm tại Thìn, một sao thủ Mệnh; Cự Môn thuộc tam phương tứ chính Mệnh.',
    note:'Xét cả hai chiều theo PDF 206, 385; hiểu “gặp” theo tam phương tứ chính.',
  });
  const tat = palace('Tật ách');
  add('nhat-nguyet-tat-ach', tat, needs(NHAT_NGUYET,[tat]), {
    condition:'Thái Dương và Thái Âm đồng cung Tật Ách.', note:'Đây chỉ là tên tổ hợp sao, không phải chẩn đoán sức khỏe.',
  });
  const catMenh = any(m,GOOD);
  add('nhat-nguyet-giap-menh', branch==='Mùi' && sun==='Ngọ' && moon==='Thân' && catMenh.length && menh.tuan===false && menh.triet===false,
    [...needs(['Vũ khúc','Tham lang',catMenh[0]],m),...pair], {
      condition:'Vũ Tham ở Mệnh Mùi, có cát tinh đồng cung, Nhật Ngọ Nguyệt Thân giáp hai bên; Mệnh không có Tuần/Triệt.',
      note:'Nhánh riêng ở cuối mục Tham Vũ đồng hành. Không suy từ thế giáp bất kỳ.',
    });
  add('nguyet-chieu-han-dam', branch==='Tuất', needs(['Thái âm'],m), {
    condition:'Thái Âm tại Tuất thủ Mệnh.', note:'Chỉ xét vị trí ở cung Mệnh theo tên gọi tại PDF 372.',
  });
  add('nguyet-lang-thien-mon', night && branch==='Hợi' && good.length,
    [...needs(['Thái âm'],m), ...plusGood()], {
      condition:'Sinh ban đêm, Thái Âm thủ Mệnh Hợi, có cát tinh gia hội tại tam phương tứ chính.',
      extraEvidence:`Giờ sinh: ${hour}`, note:`PDF 373 xét phá cách khi có sát tinh ở chính Mệnh. Chưa xét điều kiện Hóa Lộc/Quyền chặt hơn ở PDF 374. ${hourNote}`,
    });
  const luongAm = ['Thiên lương','Thái âm'];
  const ham = luongAm.some(s => at(m,s) && rank(s,'H'));
  const hung = any(four,[...SAT_KY,'Thiên hình','Thiên riêu','Đại hao']);
  add('thien-luong-cung-nguyet', ham && none(four,GOOD) && hung.length, [...needs(luongAm,four),...needs(hung,four)], {
    condition:'Thiên Lương hoặc Thái Âm hãm địa thủ Mệnh, gặp sao còn lại; có hung tinh nhưng không có cát tinh trong nhóm xét tại tam phương tứ chính.',
    note:'Hãm theo PDF 373: Lương tại Tỵ, Hợi, Thân; Âm tại Mão, Thìn, Tỵ, Ngọ, Mùi. Chỉ sao thủ Mệnh bắt buộc hãm.',
  });
}

function liemSat(c, add) {
  const {m, menh, than, thanMenh, branch, four, opposite, tamHop, tamChieu, branchOf, palace,
    at, all, any, none, split, year, rank} = c;
  const satPhaLang = ['Thất sát','Phá quân','Tham lang'];
  add('sat-pha-lang', new Set(satPhaLang.map(c.position)).size===3, needs(satPhaLang,tamHop), {
    condition:'Thất Sát, Phá Quân, Tham Lang chia nhau ba cung Mệnh–Tài–Quan, mỗi cung một sao.',
    note:'Bộ tam hợp còn gọi Trúc la tam hạn (PDF 101, 411, 880–881); không lấy sao ở Thiên Di thay tam hợp.',
  });
  const vu = at([menh,palace('Tài bạch')],'Vũ khúc');
  add('linh-xuong-da-vu', yes(['Tân','Nhâm'],year) && yes(['Thìn','Tuất'],branchOf(vu)),
    [...needs(['Vũ khúc'],[vu]), ...needs(['Linh tinh','Văn xương','Đà la'],c.around(vu))], {
      pdfPage:vu===menh ? 234 : 259,
      condition:`Năm Tân/Nhâm, Vũ Khúc ở ${vu?.cung} tại Thìn/Tuất; Linh Tinh, Văn Xương và Đà La hội đủ ở tam phương tứ chính của cung này.`,
      extraEvidence:`Can năm sinh: ${year}`, note:'Câu đầu PDF 234 ghi Hỏa Tinh nhưng tên, đoạn sau và PDF 240, 677 đều chỉ Đà La. Xét Đà La, không thay bằng Hỏa Tinh.',
    });
  add('liem-trinh-van-vu', yes(['Dần','Thân'],branch), [...needs(['Liêm trinh'],m),...needs(VAN,opposite)], {
    condition:'Liêm Trinh thủ Mệnh Dần/Thân, Văn Xương và Văn Khúc cùng ở đối cung.',
    note:'Xét hẹp nghĩa “củng” theo PDF 100, không lấy riêng một Văn tinh hoặc chỉ tam hợp.',
  });
  add('quyen-tinh-trieu-vien', yes(['Mùi','Thân'],branch) && none(four,TU_SAT), needs(['Liêm trinh'],m), {
    condition:'Liêm Trinh thủ Mệnh Mùi hoặc Thân, không gặp tứ sát tại tam phương tứ chính.',
    note:'Tên khác trong mục này là Hùng túc triều viên, nhưng PDF 550 mô tả điều kiện khác, không mặc nhiên coi hai nhánh như nhau.',
  });
  const liemSat = ['Liêm trinh','Thất sát'];
  const dong = yes(['Sửu','Mùi'],branch) && all(m,liemSat);
  const phan = than && split(thanMenh,...liemSat);
  const chieu = yes(['Mão','Dậu'],branch) && at(m,'Thất sát') && at(tamChieu,'Liêm trinh');
  const hung = any(four,[...SAT_KY,'Thiên hình']);
  add('sat-cung-liem-trinh', (dong || phan || chieu) && none(four,GOOD) && hung.length,
    [...needs(liemSat,phan ? thanMenh : tamHop),...needs(hung,four)], {
      condition:(dong ? 'Liêm Sát cùng thủ Mệnh Sửu/Mùi.' : phan ? 'Liêm Trinh và Thất Sát phân thủ Mệnh, Thân.' :
        'Thất Sát thủ Mệnh Mão/Dậu, Liêm Trinh ở Tài hoặc Quan.') + ' Tam phương tứ chính Mệnh có Sát, Hình hoặc Kỵ và không có cát tinh trong nhóm xét.',
      extraEvidence:phan ? `Thân cư ${placeName(than)}` : '', note:'Cả ba nhánh đều phải kiểm tra điều kiện loại cát tinh ở PDF 303.',
    });
  const satKy = any(four,SAT_KY);
  add('liem-trinh-lo-thuong', dong && satKy.length, [...needs(liemSat,m),...needs(satKy,four)], {
    condition:'Liêm Trinh và Thất Sát đồng thủ Mệnh Sửu/Mùi, gặp ít nhất một sao trong lục sát hoặc Hóa Kỵ tại tam phương tứ chính.',
    note:'Tên cổ chỉ tổ hợp sao, không dự báo tai nạn hay sự kiện. Sách còn yêu cầu xét Điền Trạch và vận hạn khi luận.',
  });
  add('sinh-bat-phung-thoi', khongVong(menh), needs(['Liêm trinh'],m), {
    condition:'Liêm Trinh thủ Mệnh và chính cung Mệnh có Tuần hoặc Triệt.', extraEvidence:`${khongVong(menh)} · ${placeName(menh)}`,
    note:'Không Vong theo PDF 809, không lấy Thiên Không, Địa Không hay Địa Kiếp thay thế.',
  });
  const van = any(m,VAN).filter(s=>rank(s,'MV'));
  const cat = any(tamHop,GOOD.filter(s=>!VAN.includes(s)));
  add('van-luong-chan-ky', rank('Thiên lương','MV') && van.length && cat.length,
    [...needs(['Thiên lương',...van],m), ...needs(cat.slice(0,1),tamHop)], {
      condition:'Thiên Lương đồng thủ Mệnh với Văn Xương hoặc Văn Khúc, cả hai miếu/vượng; tam hợp Mệnh có thêm Lộc Tồn, cát Hóa, Tả Hữu hoặc Khôi Việt.',
      note:'Tra riêng vượng độ của Lương, Xương, Khúc theo PDF 513, 615, 630. Không tính chính Văn tinh đó làm cát tinh bổ sung.',
    });
  add('sat-cu-tuyet-dia', yes(['Dần','Thân','Tỵ','Hợi'],branch) && norm(menh.trang_sinh)==='tuyệt',
    [...needs(['Thất sát'],m),...needs(['Kình dương','Hỏa tinh'],four)], {
      condition:'Thất Sát thủ Mệnh Dần, Thân, Tỵ hoặc Hợi, tại Tuyệt của vòng Tràng Sinh, gặp cả Kình Dương và Hỏa Tinh ở tam phương tứ chính.',
      extraEvidence:`Vòng Tràng Sinh: Tuyệt · ${placeName(menh)}`, note:'Chỉ xét bản mệnh theo PDF 550–551, không suy luận tuổi thọ.',
    });
  const quan = palace('Quan lộc');
  add('hao-cu-loc-vi', quan && none(c.around(quan),GOOD), needs(['Phá quân'],[quan]), {
    condition:'Phá Quân ở cung Quan Lộc, không có cát tinh trong nhóm xét ở tam phương tứ chính của Quan Lộc.',
    note:'Đối chiếu vị trí Hao và loại trường hợp có cát tinh gia hội. Không suy rộng ví dụ can năm ở PDF 585.',
  });
}

// Giáp luôn xét quanh đúng cung có Ấn. Nếu một cung có nhiều vai trò
// (chẳng hạn Thân cư Thiên Di) vẫn chỉ trả một thẻ cho cùng một tổ hợp.
function giapAn(c, add) {
  const {menh, than, opposite, position, palace, rank, flank, sides, gender} = c;
  const tuong = position('Thiên tướng');
  const phuThe = palace('Phu thê');
  if (tuong && rank('Thiên tướng','H') && flank('Hóa kỵ','Kình dương',tuong)) {
    const page = [menh,than].includes(tuong) ? 484 : tuong===phuThe ? 501 : tuong===opposite[0] ? 505 : null;
    add('hinh-ky-giap-an', page, [...needs(['Thiên tướng'],[tuong]),...needs(['Hóa kỵ','Kình dương'],sides(tuong))], {
      pdfPage:page,
      condition:`Thiên Tướng hãm tại ${placeName(tuong)}; Hóa Kỵ và Kình Dương ở hai cung kề, mỗi sao một bên.`,
      extraEvidence:tuong===than ? `Thân cư ${placeName(than)}` : '',
      note:'Theo định nghĩa ở PDF 483–484, kiểm tra thêm tại Phu Thê và Thiên Di khi sách dẫn tên cách. Không phải Hình tù giáp ấn.',
    });
  }

  // PDF 485 ghi Phủ, nhưng 483 và 486 ghi Tướng. Không lấy sao của hai
  // phiên bản ghép lại. Từng đoạn ngoài Mệnh có thêm điều kiện riêng.
  const loc = 'Hóa lộc', vu = 'Vũ khúc', luong = 'Thiên lương';
  const variants = [
    {pdfPage:486, center:menh, tai:[vu,loc]},
    {pdfPage:483, center:than, tai:[loc], extraEvidence:than ? `Thân cư ${placeName(than)}` : ''},
    {pdfPage:505, center:opposite[0], tai:[vu,loc]},
    {pdfPage:267, center:palace('Phụ mẫu'), tai:[loc], same:[vu]},
    {pdfPage:132, center:norm(gender)==='nữ' && phuThe, tai:[loc], same:['Tử vi'], extraEvidence:`Giới tính: ${gender}`},
    {pdfPage:509, center:palace('Điền trạch'), tai:[vu]},
    {pdfPage:485, center:menh, tai:[vu,loc], star:'Thiên phủ'},
  ];
  for (const {pdfPage, center, tai, same=[], star='Thiên tướng', extraEvidence=''} of variants) {
    const stars = [star,...same];
    if (!center || !c.all([center],stars)) continue;
    const giap = tai.filter(s => flank(luong,s,center));
    if (!giap.length) continue;
    add('tai-am-giap-an', true, [...needs(stars,[center]),...needs([luong,...giap],sides(center))], {
      pdfPage, extraEvidence,
      condition:`${stars.join(' và ')} ở ${center.cung}; Thiên Lương và ${giap.join(' hoặc ')} kẹp hai bên cung này.`,
      note:'PDF 483, 486 ghi Thiên Tướng; PDF 485 ghi Thiên Phủ. Chỉ hiện nhánh có sao thực tế trên bàn.',
    });
    break;
  }
}

function thamCu(c, add) {
  const {menh, than, m, thanMenh, branch, four, year, good, at, all, any, rank, palace} = c;
  const sat = any(four,TU_SAT);
  add('quan-tu-tai-da', sat.length && good.length && good.every(s => rank(s,'H')),
    [...needs(['Tham lang'],m), ...needs(['Thiên hình',...sat,...good],four)], {
      condition:'Tham Lang thủ Mệnh, có Thiên Hình và ít nhất một trong tứ sát ở tam phương tứ chính. Có cát tinh nhưng tất cả cát tinh trong nhóm xét đều hãm.',
      note:'Chỉ chấp nhận cát tinh xác định được là hãm theo sách. Không coi thiếu cát tinh hoặc thiếu vượng độ là lạc hãm.',
    });
  const liemTham = branch==='Hợi' && all(m,['Liêm trinh','Tham lang']);
  const duongDa = any(m,['Kình dương','Đà la']);
  const dongSat = yes(['Tý','Hợi'],branch) && duongDa.length;
  const other = liemTham ? needs(['Liêm trinh'],m) : dongSat ? needs(duongDa,m) : needs(['Thiên hình','Hóa kỵ',...sat],four);
  add('phiem-thuy-dao-hoa', liemTham || dongSat || (branch==='Tý' && sat.length), [...needs(['Tham lang'],m), ...other], {
    pdfPage:liemTham ? 413 : dongSat ? 416 : 410,
    condition:liemTham ? 'Liêm Trinh và Tham Lang cùng thủ Mệnh tại Hợi.' : dongSat ?
      'Tham Lang cùng thủ Mệnh Tý/Hợi với Kình Dương hoặc Đà La.' :
      'Tham Lang thủ Mệnh Tý, có Thiên Hình, Hóa Kỵ và ít nhất một trong tứ sát tại tam phương tứ chính.',
    note:'Phân biệt các đoạn PDF 410, 413 và 416; không suy diễn đời tư hay phẩm chất.',
  });
  const cu = at(thanMenh,'Cự môn');
  const satPalace = cu===menh && any(m,TU_SAT).length ? menh : cu===menh ? than : menh;
  const satThu = any([satPalace],TU_SAT);
  add('cu-phung-tu-sat', cu && rank('Cự môn','H') && satThu.length,
    [...needs(['Cự môn'],[cu]),...needs(satThu,[satPalace])], {
      condition:'Cự Môn hãm ở tứ mộ; gặp sao thuộc tứ sát cùng thủ Mệnh hoặc Cự Môn và sát tinh phân thủ Mệnh, Thân.',
      extraEvidence:cu && cu!==satPalace && than ? `Thân cư ${placeName(than)}` : '',
      note:'Tứ sát ở đây là nhóm Kình, Đà, Hỏa, Linh (ít nhất một sao), không đòi Kình và Đà cùng cung. Không tính chỉ hội chiếu.',
    });
  const tat = palace('Tật ách');
  const kyAm = at([...thanMenh,tat],'Cự môn');
  add('ky-am', kyAm && norm(year)==='đinh', needs(['Cự môn','Hóa kỵ'],[kyAm]), {
    condition:'Cự Môn Hóa Kỵ năm Đinh tại Mệnh, Thân hoặc Tật Ách. Hai sao phải ở đúng cùng một cung.',
    extraEvidence:`Can năm sinh: ${year}${kyAm && kyAm===than ? ` · Thân cư ${placeName(than)}` : ''}`,
    note:'Chỉ xét chính Cự Môn hóa Kỵ năm sinh, không nhận Kỵ của sao khác hay dùng Hỏa Tinh thay thế.',
  });
}
