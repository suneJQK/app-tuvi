import {
  BRANCHES, STEMS, norm, needs, yes, placeName, khongVong, GOOD, VAN, TA_HUU, KHOI_VIET,
  NHAT_NGUYET, TU_SAT, LUC_SAT, KHONG_KIEP,
} from './nam-phai-chart.js';

export function matchOtherStars(c, add, result) {
  vanQuy(c, add);
  locMa(c, add);
  otherPalaces(c, add);
  matchPeriods(c, add, result);
}

function vanQuy(c, add) {
  const {menh, m, thanMenh, branchOf, four, tamChieu, opposite, palace, any, all, none, split,
    flank, sides, position, rank, mainIn, noMain, good, plusGood} = c;
  const van = thanMenh.find(p => (p===menh ? any(m,VAN).length : all([p],VAN)) && flank(...KHONG_KIEP,p));
  if (van) {
    add('van-tinh-ngo-giap', true, [...needs(any([van],VAN),[van]), ...needs(KHONG_KIEP,sides(van))], {
      condition:(van===menh ? 'Văn Xương hoặc Văn Khúc thủ Mệnh.' : 'Cả Xương và Khúc thủ Thân.') +
        ' Địa Không và Địa Kiếp giáp hai bên, mỗi sao một cung.',
      extraEvidence:van===menh ? '' : `Thân cư ${placeName(van)}`,
      note:'Chỉ nhận diện thế giáp, chưa luận chính tinh miếu vượng, cát tinh và hung tinh gia hội.',
    });
  }
  // PDF 620 định nghĩa rộng hơn 755 (tất cả khoa tinh, không chỉ Hóa Khoa).
  const ky = position('Hóa kỵ');
  const khoa = any([ky],[...KHOI_VIET,...VAN,'Hóa khoa']);
  const sat = any([ky],LUC_SAT);
  add('khoa-tinh-ham', khoa.length && sat.length, needs([...khoa,...sat,'Hóa kỵ'],[ky]), {
    pdfPage:khoa.includes('Hóa khoa') ? 755 : 620,
    condition:'Khôi, Việt, Xương, Khúc hoặc Hóa Khoa đồng cung với cả Hóa Kỵ và ít nhất một sao trong lục sát.',
    note:'Xét hẹp yêu cầu cả sát lẫn kỵ tại cùng một cung, không ghép các sao ở những cung khác nhau.',
  });
  const fromOutside = four.slice(1);
  const satChieu = any(fromOutside,LUC_SAT);
  add('khoa-tinh-phung-pha', satChieu.length, [...needs(['Hóa khoa'],m), ...needs(satChieu,fromOutside)], {
    condition:'Hóa Khoa thủ Mệnh, có sao thuộc lục sát từ Tài, Quan hoặc Di chiếu về.',
    note:'Xét nhánh xung hoặc tam hợp chiếu, không lấy riêng sát tinh đồng cung hay Hóa Kỵ thay cho lục sát.',
  });

  const chieu = split(tamChieu,...KHOI_VIET);
  const area = chieu ? tamChieu : [menh, palace('Phu thê'), ...opposite];
  const companions = good.filter(s => !KHOI_VIET.includes(s));
  const khoiViet = chieu || (any(m,KHOI_VIET).length===1 && split(area,...KHOI_VIET));
  add('thien-at-cung-menh', khoiViet && mainIn(menh,'MV') && companions.length,
    [...needs(KHOI_VIET,area),...needs(menh.chinh_tinh.map(s=>s.ten),m), ...needs(companions.slice(0,1),four)], {
      pdfPage:chieu ? 654 : 655,
      condition:(chieu ? 'Thiên Khôi và Thiên Việt chia nhau hai cung Tài và Quan để chiếu Mệnh.' :
        'Một trong Khôi, Việt ở Mệnh và sao còn lại ở Phu Thê hoặc Thiên Di.') +
        ' Mệnh có chính tinh, đều miếu/vượng, và có thêm cát tinh gia hội.',
      note:'Dùng điều kiện bổ sung của PDF 655 cho cả nhánh tam phương ở PDF 654; không dùng chính Khôi Việt làm cát tinh bổ sung.',
    });
  add('khoi-viet-giap-menh', flank(...KHOI_VIET), needs(KHOI_VIET,sides(menh)), {
    condition:'Thiên Khôi và Thiên Việt ở hai cung kề Mệnh, mỗi sao một bên.',
    note:'Chỉ xét thế giáp ở PDF 654, 657, không đồng nhất với Thiên Ất củng Mệnh.',
  });
  // “Thân Mệnh” tại PDF 641: xét từng cung. Nếu ép Thân đồng cung Mệnh
  // (giờ Tý/Ngọ), Tả Hữu không thể cùng ở đó theo phép an của engine.
  const taHuu = thanMenh.find(p => yes(['Sửu','Mùi'],branchOf(p)) && all([p],TA_HUU));
  const areaTaHuu = c.around(taHuu);
  const taHuuGood = any(areaTaHuu,GOOD.filter(s=>!TA_HUU.includes(s)));
  add('ta-huu-dong-cung', taHuu && taHuuGood.length,
    [...needs(TA_HUU,[taHuu]),...needs(taHuuGood.slice(0,1),areaTaHuu)], {
      condition:'Tả Phù và Hữu Bật đồng thủ Mệnh hoặc Thân tại Sửu/Mùi, có thêm cát tinh tại tam phương tứ chính của cung đó.',
      extraEvidence:taHuu && taHuu!==menh ? `Thân cư ${placeName(taHuu)}` : '',
      note:'Đọc “cung Thân Mệnh” là Thân hoặc Mệnh, không buộc hai cung trùng nhau (PDF 641–642).',
    });
  add('phu-bat-giap-menh', flank(...TA_HUU), needs(TA_HUU,sides(menh)), {
    condition:'Tả Phù và Hữu Bật ở hai cung kề Mệnh, mỗi sao một bên.',
    note:'Chỉ xét thế giáp; không tự xếp quý cách theo tháng sinh hay Tử Vi.',
  });
  const mieu = any(m,TU_SAT).filter(s=>rank(s,'M'));
  add('quyen-sat-hoa-loc', mieu.length && good.length, [...needs(mieu,m),...plusGood()], {
    condition:'Có Kình Dương, Đà La, Hỏa Tinh hoặc Linh Tinh nhập miếu thủ Mệnh và cát tinh gia hội tại tam phương tứ chính.',
    note:'Kình/Đà miếu tại tứ mộ; Hỏa/Linh miếu tại Dần, Ngọ, Tuất (PDF 664, 677, 683, 694). Tên cách không bắt buộc có sao Hóa Lộc.',
  });
  for (const [id, star, other] of [['menh-ly-phung-khong','Địa không','Địa kiếp'],['menh-ly-phung-kiep','Địa kiếp','Địa không']]) {
    add(id, noMain(menh) && none(m,[other]), needs([star],m), {
      condition:`Mệnh vô chính diệu, trong cặp Không Kiếp chỉ có ${star} thủ Mệnh.`,
      note:'Tách nhánh Kiếp theo PDF 709 để không đếm hai lần. Sao Không đi nghịch theo giờ ở PDF 27, 701 ứng với Địa Không của app.',
    });
  }
}

function locMa(c, add) {
  const {m, menh, thanMenh, branch, four, year, palace, position, at, any, all, none, sides, flank, mainIn} = c;
  const ma = position('Thiên mã');
  const loc = any(m,['Lộc tồn','Hóa lộc']);
  add('loc-ma-boi-an', yes(['Dần','Thân'],branch) && loc.length, needs(['Thiên tướng','Thiên mã',...loc],m), {
    condition:'Thiên Tướng, Thiên Mã cùng thủ Mệnh Dần/Thân với Lộc Tồn hoặc Hóa Lộc.',
    note:'Lấy nhánh miếu/vượng theo PDF 485: Tướng miếu, Mã vượng tại Dần/Thân (PDF 484, 724). PDF 714 ghi nhập miếu.',
  });
  const thienLoc = {Dần:'Giáp', Mão:'Ất', Thân:'Canh', Dậu:'Tân'};
  add('thien-loc-trieu-vien', thienLoc[branch] && norm(year)===norm(thienLoc[branch]), needs(['Lộc tồn'],m), {
    condition:'Lộc Tồn thủ Mệnh đúng cặp Giáp–Dần, Ất–Mão, Canh–Thân hoặc Tân–Dậu.',
    extraEvidence:`Can năm sinh: ${year}`, note:'Nằm trong mục Lộc Mã giao trì, không đòi thêm Thiên Mã. Chữ “Thâ” ở PDF 715 được đọc là Thân.',
  });
  const quyenLoc = ['Hóa quyền','Hóa lộc'];
  add('quyen-loc-tuan-phung', all(four,quyenLoc), needs(quyenLoc,four), {
    condition:all(m,quyenLoc) ? 'Hóa Quyền và Hóa Lộc cùng thủ Mệnh.' : 'Hóa Quyền và Hóa Lộc gặp nhau tại tam phương tứ chính Mệnh.',
    note:'Hai nhánh ở PDF 733 chỉ tính một lần. Không dùng Lộc Tồn thay Hóa Lộc.',
  });
  const target = [...thanMenh, palace('Phụ mẫu')].find(p => p && flank('Kình dương','Đà la',p));
  if (target) {
    const giap = needs(['Kình dương','Đà la'],sides(target));
    const extraEvidence = target===c.than ? `Thân cư ${placeName(target)}` : `Cung được giáp: ${placeName(target)}`;
    add('duong-da-giap-ky', true, [...needs(['Lộc tồn','Hóa kỵ'],[target]),...giap], {
      condition:'Lộc Tồn và Hóa Kỵ cùng ở Mệnh, Thân hoặc Phụ Mẫu, Kình Dương và Đà La kẹp hai bên.', extraEvidence,
      note:'Theo PDF 666 và phạm vi cung nêu ở PDF 937. Không nhận Hóa Kỵ chỉ hội chiếu.',
    });
    add('duong-da-giap-khong', c.noMain(target), giap, {
      condition:'Kình Dương và Đà La ở hai bên Mệnh, Thân hoặc Phụ Mẫu vô chính diệu.', extraEvidence,
      note:'Hiểu “Không cung” là không có chính tinh, không phải gặp sao Không hay có Tuần/Triệt.',
    });
  }
  const khong = position('Địa không');
  const locGap = any([khong],['Lộc tồn','Hóa lộc']);
  add('loc-phung-luong-sat', khongVong(khong) && locGap.length, needs([...locGap,...KHONG_KIEP],[khong]), {
    condition:'Lộc Tồn hoặc Hóa Lộc đồng cung Không Kiếp và cung đó có Tuần hoặc Triệt.',
    extraEvidence:khong ? `${khongVong(khong)} · ${placeName(khong)}` : '',
    note:'Chỉ xét đồng cung. Không Kiếp theo giờ (PDF 27, 701) khác với Không Vong (PDF 809).',
  });
  add('thien-ma-lac-khong-vong', khongVong(ma), needs(['Thiên mã'],[ma]), {
    condition:'Thiên Mã ở cung có Tuần hoặc Triệt trên bàn số gốc.',
    extraEvidence:ma ? `${khongVong(ma)} · ${placeName(ma)}` : '',
    note:'Gộp mục 4.3 và nhánh Tuần trung Không Vong ở PDF 725–726; không dùng Tuần thay Triệt trong câu phú riêng tại PDF 727.',
  });
  const noBoc = palace('Nô bộc','Bộc dịch','Giao hữu');
  const locKhoa = at([noBoc],'Hóa lộc') ? 'Hóa lộc' : 'Hóa khoa';
  const companions = any([noBoc],GOOD.filter(s=>!['Lộc tồn','Hóa quyền',locKhoa].includes(s)));
  add('loc-cu-no-boc', mainIn(menh,'B') && none(m,GOOD) && (locKhoa==='Hóa khoa' || companions.length),
    [...needs(menh.chinh_tinh.map(s=>s.ten),m),...needs(['Lộc tồn','Hóa quyền',locKhoa,...companions],[noBoc])], {
      pdfPage:locKhoa==='Hóa lộc' ? 717 : 750,
      condition:`Chính tinh ở Mệnh đều bình, không có thêm cát tinh trong nhóm xét; Nô Bộc có Lộc Tồn, Hóa Quyền, ${locKhoa}${locKhoa==='Hóa lộc' ? ' và thêm cát tinh' : ''}.`,
      note:'Quy ước hẹp cho “bình bình”, không tính Mệnh vô chính diệu. PDF 717, 741 ghi Hóa Lộc; PDF 750 ghi Hóa Khoa.',
    });
}

function otherPalaces(c, add) {
  const {m, four, palace, branchOf, any} = c;
  const tuTuc = palace('Tử tức','Tử nữ');
  add('bach-ho-tang-mon', tuTuc, needs(['Kình dương','Bạch hổ'],[tuTuc]), {
    condition:'Kình Dương và Bạch Hổ cùng ở cung Tử Tức (Tử Nữ).',
    note:'Theo định nghĩa ở PDF 672 và 818, không thay cặp sao bằng tên gọi của cách.',
  });
  const huynh = palace('Huynh đệ');
  add('pha-nhan', huynh, needs(['Thiên hình','Kình dương'],[huynh]), {
    condition:'Thiên Hình và Kình Dương đồng cung Huynh Đệ.',
  });
  const phuc = any(m,['Thai phụ','Phong cáo']);
  add('phuc-tho', phuc.length, [...needs(phuc,m),...needs([...KHOI_VIET,...TA_HUU],four)], {
    condition:'Thai Phụ hoặc Phong Cáo thủ Mệnh, hội đủ Khôi Việt, Tả Hữu ở tam phương tứ chính.',
    note:'Đài Phụ (Đài Phù ở bảng an theo giờ, PDF 27) tương ứng Thai Phụ trên lá số; không phải Tả Phù.',
  });
  const phuThe = palace('Phu thê');
  add('nhat-minh-nhat-am', yes(['Sửu','Mùi'],branchOf(phuThe)), needs(NHAT_NGUYET,[phuThe]), {
    condition:'Thái Dương và Thái Âm đồng cung Phu Thê tại Sửu hoặc Mùi.',
    note:'Theo tiêu đề mục (2) PDF 929–930; phần thân nhắc tên cách khác. Không suy diễn tình trạng hôn nhân.',
  });
  const loanHy = any([phuThe],['Hồng loan','Thiên hỷ']);
  add('bat-trach-mon', loanHy.length, needs(['Hóa quyền','Hóa lộc',...loanHy],[phuThe]), {
    condition:'Cung Phu Thê có Hóa Quyền, Hóa Lộc và Hồng Loan hoặc Thiên Hỷ.',
    note:'Chỉ đối chiếu theo nghĩa Quyền và Lộc là hai sao Hóa năm sinh, không kết luận về đời tư.',
  });
}

// Chỉ các quy tắc này phụ thuộc năm xem. Không lấy năm sinh, can cung hoặc giờ
// thiết bị để lấp chỗ trống khi engine chưa tính được lớp hạn tương ứng.
function matchPeriods(c, add, result) {
  const viewYear = result.chart?.viewing?.year;
  const han = result.han;
  if (!Number.isInteger(viewYear) || viewYear < 4 || !han) return;
  const can = STEMS[(viewYear-4)%10];
  const chi = BRANCHES[(viewYear-4)%12];
  const period = `${viewYear} (${can} ${chi})`;
  const {branch, m, than, branchOf, year, position, any} = c;
  const luuNien = han.luu_nien?.cung_nam_dia_chi;
  add('duong-da-diep-tinh', luuNien===chi && yes(['Bính','Mậu'],can) && yes(['Bính','Mậu'],year) &&
    branch==='Ngọ' && branchOf(than)==='Thìn', [...needs(['Kình dương'],m),...needs(['Đà la'],[than])], {
      period, condition:'Can sinh và can năm xem đều thuộc Bính/Mậu. Kình Dương thủ Mệnh Ngọ, Đà La ở cung an Thân tại Thìn.',
      extraEvidence:`Can năm sinh: ${year} · Năm xem ${period}: Lưu Kình tại Ngọ, Lưu Đà tại Thìn`,
      note:'Chỉ xét ví dụ cụ thể tại PDF 665, suy vị trí lưu theo can Bính/Mậu như sách nêu, không an lại sao trên bàn.',
    });
  const ma = position('Thiên mã');
  if (!ma) return;
  const layers = [
    ['Đại vận', han.dai_van?.dia_chi], ['Tiểu vận', han.tieu_van?.dia_chi],
    ['Lưu niên', luuNien===chi ? luuNien : null],
  ].filter(([,b]) => b===branchOf(ma)).map(([name])=>name);
  const sat = any([ma],[...TU_SAT,'Hóa kỵ']);
  add('loc-suy-ma-khon', layers.length && (sat.length || khongVong(ma)),
    needs(['Lộc tồn','Thiên mã',...KHONG_KIEP,...sat],[ma]), {
      period, condition:'Đại vận, Tiểu vận hoặc Lưu niên đến cung có Lộc Tồn, Thiên Mã và Không Kiếp đồng cung, thêm tứ sát, Hóa Kỵ hoặc Không Vong.',
      extraEvidence:`${layers.join(', ')} ${period} · ${placeName(ma)}${khongVong(ma) ? ` · ${khongVong(ma)}` : ''}`,
      note:'Xét hẹp hạn đến tổ hợp trên bản mệnh. Không Kiếp tính theo giờ (PDF 27, 701); không tự thêm lưu tinh.',
    });
}
