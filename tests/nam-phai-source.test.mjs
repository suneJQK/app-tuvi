import { test } from 'node:test';
import assert from 'node:assert/strict';
import corpus from '../web/js/nam-phai-source-data.js';
import book from '../web/js/nam-phai-page-data.js';
import { sectionsForStar, renderStarSource, searchBook, renderBookResults, indexCachSections, searchCachCatalog, renderCachCatalog } from '../web/js/nam-phai-source.js';

test('chỉ mục có đủ trang nguồn và không gộp nhầm sao, cung', () => {
  assert.equal(corpus.entries.length,268);
  assert.equal(new Set(corpus.entries.map(e=>e.star)).size,23);
  assert.equal(new Set(corpus.entries.map(e=>`${e.star}/${e.house}`)).size,268);
  for (const e of corpus.entries) {
    assert.ok(e.pages.length && e.pages[0].text.includes(e.heading));
    assert.ok(e.pages.every(p=>p.page>=1 && p.page<=1000 && p.text.length));
    assert.ok(e.pages.every(p=>book.pages[p.page-1].includes(p.text)), `${e.star} / ${e.house}: nội dung không đúng trang`);
  }
  const x=sectionsForStar({ten:'Thiên Cơ',cung:[{cung:'Tài bạch',dia_chi:'Thân'}]},corpus);
  assert.equal(x[0].sections.length,1);
  assert.equal(x[0].sections[0].pages[0].page,179);
  assert.match(x[0].sections[0].heading,/Thiên Cơ nhập cung Tài Bạch/i);
  assert.deepEqual(sectionsForStar({ten:'Thiên Cơ',cung:[{cung:'Điền trạch'}]}, {entries:corpus.entries.filter(e=>e.house==='Tài bạch')})[0].sections,[]);
});

test('đề phòng nhầm tiêu đề Thiên Đồng, trường hợp thiếu dữ liệu và biến thể Kị/Kỵ', () => {
  const mismatch=sectionsForStar({ten:'Thiên Đồng',cung:[{cung:'Phụ mẫu'}]},corpus)[0].sections[0];
  assert.match(mismatch.note,/Tiêu đề PDF ghi Thiên Cơ/); assert.equal(mismatch.pages[0].page,298);
  assert.equal(sectionsForStar({ten:'Hóa kỵ',cung:[{cung:'Mệnh'}]},corpus)[0].sections[0].pages[0].page,763);
  const liem=sectionsForStar({ten:'Liêm Trinh',cung:[{cung:'Phụ mẫu'}]},corpus)[0].sections[0];
  assert.match(liem.note,/đánh số mục này là 4.12/); assert.equal(liem.pages[0].page,339);
  const hinh=sectionsForStar({ten:'Hóa kỵ',cung:[{cung:'Phụ mẫu'}]},corpus)[0].sections[0];
  assert.ok(hinh.pages.every(p=>p.page<779), 'không lấy lẫn chương Thiên Hình');
  const rieu=sectionsForStar({ten:'Thiên riêu',cung:[{cung:'Huynh đệ'}]},corpus)[0].sections[0];
  assert.match(rieu.note,/ghi Văn Khúc/);
  assert.ok(sectionsForStar({ten:'Thiên hỷ',cung:[{cung:'Mệnh'}]},corpus)[0].sections.length);
  assert.equal(sectionsForStar({ten:'Quan phù',cung:[{cung:'Mệnh'}]},corpus)[0].sections.length,0);
});

test('nội dung trích xuất được escape; không khẳng định nguyên đoạn đều đúng với lá số', () => {
  const star={ten:'Tử vi',cung:[{cung:'Mệnh',dia_chi:'<img>'}]};
  const html=renderStarSource(star,{title:'<b>nguồn</b>',entries:[{star:'Tử vi',house:'Mệnh',heading:'<svg>',note:'<b>',pages:[{page:107,text:'<script>alert(1)</script>'}]}]});
  assert.doesNotMatch(html,/<script>|<svg>|<img>/); assert.match(html,/&lt;script&gt;/);
  assert.match(html,/không phải tất cả điều kiện/); assert.match(html,/PDF 107/);
});

test('tìm toàn bộ lớp chữ theo trang, không phân biệt dấu; phân trang và báo trang không OCR', () => {
  assert.equal(book.pages.length,1000);
  assert.deepEqual(book.pages.flatMap((x,i)=>x ? [] : [i+1]),[1,2,10,999,1000]);
  const result=searchBook(book,'thien co thien luong dong thin tuat');
  assert.ok(result.pages.some(p=>p.page===155));
  assert.match(searchBook(book,'a').error,/ít nhất 2/);
  const sample={pages:Array.from({length:22},(_,i)=>({page:i+1,text:`<img> ${i}`})),error:''};
  const first=renderBookResults(sample), second=renderBookResults(sample,10);
  assert.match(first,/1–10/); assert.match(second,/11–20/);
  assert.match(second,/&lt;img&gt;/); assert.doesNotMatch(second,/<img>/);
  assert.match(renderBookResults({pages:[],error:''}),/chưa được OCR/);
});


test('danh mục các mục cách cục giữ đúng trang, không coi là đã khớp, tìm không dấu', () => {
  const entries=indexCachSections(book);
  assert.equal(entries.length,172);
  assert.ok(entries.every(e=>e.pages.length && e.pages[0].page===e.page));
  for(const e of entries) for(const p of e.pages) assert.ok(book.pages[p.page-1].includes(p.text), `${e.star}: sai trang ${p.page}`);
  assert.ok(entries.some(e=>e.star==='Hóa Lộc' && e.page===731 && /Tam kỳ/i.test(e.heading)));
  assert.ok(entries.some(e=>e.star==='Thái Âm' && e.page===372));
  const list=searchCachCatalog(book,'song loc'); assert.ok(list.length>=3);
  assert.match(renderCachCatalog(list),/không phải các cách đã khớp/);
  assert.match(renderCachCatalog(entries,20),/21–40/);
  assert.match(renderCachCatalog([{heading:'<img>',star:'<svg>',page:10,pages:[{page:10,text:'<script>'}]}]),/&lt;script&gt;/);
  assert.doesNotMatch(renderCachCatalog([{heading:'<img>',star:'x',page:10,pages:[]}]),/<img>/);
  assert.deepEqual(indexCachSections({pages:[]}),[]);
});
