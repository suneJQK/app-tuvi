import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { BOOKS } from '../web/js/document-books.js';
import { JSDOM } from 'jsdom';
import { IDBFactory } from 'fake-indexeddb';
import { createDocumentReader } from '../web/js/document-reader.js';

const html = await readFile(new URL('../web/index.html', import.meta.url), 'utf8');
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const waitFor = async fn => { for (let i=0;i<100;i++) { if (fn()) return; await tick(); } throw new Error('Hết thời gian chờ reader'); };

function setup(loader, indexedDB) {
  const dom = new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g,''), {url:'https://example.test/'});
  const {window} = dom, root = window.document;
  window.HTMLCanvasElement.prototype.getContext = () => ({});
  if (indexedDB) Object.defineProperty(window, 'indexedDB', {value:indexedDB});
  const reader = createDocumentReader({root, windowRef:window, loadPdfJs:loader});
  const $ = selector => root.querySelector(selector);
  return {dom, window, root, reader, $};
}
function fakePdf(n = 162) {
  return {numPages:n, async destroy() {}, async getPage(page) {
    return {getViewport:({scale})=>({width:600*scale,height:800*scale}),
      render:()=>({promise:Promise.resolve(),cancel(){}}),
      async getTextContent(){ return {items:[{str:page === 15 ? 'Kỵ chuyển Kỵ trong giáo trình' : `Trang ${page}`}]}; }};
  }};
}
const fakeLib = (pdf, calls) => ({getDocument(opts){calls.push(opts); return {promise:Promise.resolve(pdf),async destroy(){}};}});

test('trình đọc mở PDF có sẵn, chuyển trang, mục lục, zoom và tìm chữ không dấu', async () => {
  const calls = [], mock = fakePdf(), env = setup(async()=>fakeLib(mock,calls));
  const {$,reader,window} = env;
  try {
    await reader.ensureOpen();
    assert.match(calls[0].url,/docs\/giao-trinh-phi-tinh\.pdf$/);
    assert.equal(calls[0].isEvalSupported,false);
    assert.equal($('#doc-total').textContent,'/ 162');
    assert.equal($('#doc-canvas-slot canvas').getAttribute('aria-label'),'Trang PDF 1');
    $('#doc-chapter').value='15'; $('#doc-chapter').dispatchEvent(new window.Event('change'));
    await waitFor(()=>$('#doc-canvas-slot canvas')?.getAttribute('aria-label')==='Trang PDF 15');
    assert.match($('#doc-status').textContent,/trang in khoảng 13/);
    $('#doc-zoom-in').click(); await waitFor(()=>$('#doc-zoom').textContent==='125%');
    $('#doc-page').value='999'; $('#doc-page').dispatchEvent(new window.Event('change'));
    await waitFor(()=>$('#doc-canvas-slot canvas')?.getAttribute('aria-label')==='Trang PDF 162');
    assert.equal($('#doc-next').disabled,true);
    $('#doc-search').value='ky chuyen ky'; await reader.search();
    assert.match($('#doc-status').textContent,/Tìm thấy 1 trang/);
    assert.equal($('#doc-results button').textContent,'Trang 15');
    $('#doc-results button').click(); await waitFor(()=>$('#doc-canvas-slot canvas')?.getAttribute('aria-label')==='Trang PDF 15');
  } finally { env.dom.window.close(); }
});

test('Nam phái có sẵn: đúng mục lục, trang in và tìm không dấu mà không đọc từng trang PDF', async () => {
  const calls = [], pages = [], nam = fakePdf(1000);
  const getPage = nam.getPage;
  nam.getPage = n => { pages.push(n); return getPage(n); };
  const env = setup(async () => ({getDocument(opts) {
    const pdf = opts.url.endsWith('tu-vi-nam-phai.pdf') ? nam : fakePdf();
    return fakeLib(pdf, calls).getDocument(opts);
  }}));
  const {$, reader, window} = env;
  const displayed = n => $('#doc-canvas-slot canvas')?.getAttribute('aria-label') === `Trang PDF ${n}`;
  try {
    // Không cần IndexedDB hoặc tự tải sách lên. Không tải Phi Tinh trước.
    $('#doc-nam-phai').click(); await waitFor(() => displayed(1));
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://example.test/docs/tu-vi-nam-phai.pdf');
    assert.equal(calls[0].isEvalSupported, false);
    assert.equal($('#doc-title').textContent, 'Mệnh Lý Thiên Cơ – Tử Vi Nam Phái');
    assert.equal($('#doc-nam-phai').getAttribute('aria-current'), 'true');
    assert.equal($('#doc-total').textContent, '/ 1000');
    assert.doesNotMatch($('#doc-status').textContent, /trang in/);
    assert.equal($('#doc-chapter').disabled, false);
    assert.match($('#doc-chapter option[value="5"]').textContent, /Mục lục · PDF 5/);
    assert.match($('#doc-chapter option[value="102"]').textContent, /Tử Vi · tr. 92/);
    $('#doc-chapter').value = '102'; $('#doc-chapter').dispatchEvent(new window.Event('change'));
    await waitFor(() => displayed(102));
    assert.match($('#doc-status').textContent, /trang in khoảng 92/);
    $('#doc-zoom-in').click(); await waitFor(() => $('#doc-zoom').textContent === '125%');
    const beforeSearch = pages.length;
    $('#doc-search').value = 'thien co thien luong dong thin tuat'; await reader.search();
    assert.equal(pages.length, beforeSearch);
    assert.equal($('#doc-results').textContent, 'Trang 155');
    $('#doc-results button').click(); await waitFor(() => displayed(155));
    assert.match($('#doc-status').textContent, /trang in khoảng 145/);
    await reader.ensureOpen();
    assert.ok(displayed(155), 'quay lại tab không đổi sách hoặc trang');
    await reader.showPage(1000);
    assert.ok($('#doc-next').disabled); assert.doesNotMatch($('#doc-status').textContent, /trang in/);
    await reader.ensureOpen('11'); // Dẫn trang Phi Tinh khi đang đọc Nam phái.
    assert.equal(calls.length, 2);
    assert.ok(displayed(11));
    assert.match($('#doc-status').textContent, /11\/162 · trang in khoảng 9/);
    assert.equal($('#doc-chapter option[value="102"]'), null);
    assert.match($('#doc-chapter option[value="15"]').textContent, /Kỵ chuyển Kỵ/);
    assert.equal($('#doc-results').textContent, ''); assert.equal($('#doc-search').value, '');
    assert.equal($('#doc-zoom').textContent, '100%');
  } finally { env.dom.window.close(); }
});

test('đổi sách khi đang nạp: chỉ vẽ trang Nam phái được chọn cuối, bỏ yêu cầu và kết quả tìm cũ', async () => {
  const requests = [];
  const env = setup(async () => ({getDocument(opts) {
    const request = {url:opts.url, async destroy() { this.destroyed = true; }};
    request.promise = new Promise(resolve => { request.finish = resolve; });
    requests.push(request); return request;
  }}));
  const {$, reader} = env;
  try {
    const first = reader.ensureOpen(); await waitFor(() => requests.length === 1);
    const second = reader.ensureOpen('113', 'nam-phai'); await waitFor(() => requests.length === 2);
    assert.equal(requests[0].destroyed, true);
    assert.match(requests[1].url, /tu-vi-nam-phai\.pdf$/);
    await reader.openNamPhai(929); assert.equal(requests.length, 2);
    requests[1].finish(fakePdf(1000)); await second;
    requests[0].finish(fakePdf()); await first;
    assert.match($('#doc-status').textContent, /929\/1000 · trang in khoảng 919/);
    assert.equal($('#doc-canvas-slot canvas').getAttribute('aria-label'), 'Trang PDF 929');
    $('#doc-search').value = 'sat pha lang';
    const staleSearch = reader.search();
    const next = reader.openDefault(151); await waitFor(() => requests.length === 3);
    requests[2].finish(fakePdf()); await next; await staleSearch;
    assert.equal($('#doc-results').textContent, '');
    assert.match($('#doc-status').textContent, /151\/162 · trang in khoảng 149/);
  } finally { env.dom.window.close(); }
});

test('đổi file khác không chạy nội dung nhúng, giới hạn dung lượng và quay lại giáo trình', async () => {
  const calls=[], env=setup(async()=>fakeLib(fakePdf(3),calls));
  const {reader,$} = env;
  try {
    await reader.openDefault();
    await reader.openFile({name:'mau.pdf',type:'application/pdf',size:4,arrayBuffer:async()=>new Uint8Array([1,2,3,4]).buffer});
    assert.equal(calls.length,2); assert.deepEqual([...calls[1].data],[1,2,3,4]);
    assert.equal(calls[1].isEvalSupported,false); assert.equal($('#doc-chapter').disabled,true);
    assert.equal($('#doc-title').textContent,'mau.pdf');
    await reader.openFile({name:'to.pdf',size:31*1024*1024});
    assert.match($('#doc-status').textContent,/quá lớn/); assert.equal(calls.length,2);
    await reader.openDefault(2); assert.equal(calls.length,3); assert.equal($('#doc-chapter').disabled,false);
    assert.equal($('#doc-canvas-slot canvas').getAttribute('aria-label'),'Trang PDF 2');
  } finally { env.dom.window.close(); }
});

test('chọn trang tham chiếu trong khi PDF đang tải giữ đúng trang mới nhất', async () => {
  let finish; const lib = {getDocument:()=>({promise:new Promise(r=>{finish=r;}),async destroy(){}})};
  const env=setup(async()=>lib);
  try {
    const first=env.reader.ensureOpen(); await waitFor(()=>!!finish);
    await env.reader.openDefault(151); finish(fakePdf()); await first;
    assert.equal(env.$('#doc-canvas-slot').querySelector('canvas').getAttribute('aria-label'),'Trang PDF 151');
  } finally { env.dom.window.close(); }
});

test('PDF người dùng cung cấp mở được và trang đồ hình chứa hình ảnh', async () => {
  if (!Promise.withResolvers) Promise.withResolvers = () => { let resolve,reject; const promise=new Promise((res,rej)=>{resolve=res;reject=rej}); return {promise,resolve,reject}; };
  const lib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const data = new Uint8Array(await readFile(new URL('../web/docs/giao-trinh-phi-tinh.pdf',import.meta.url)));
  const pdf = await lib.getDocument({data,isEvalSupported:false,disableFontFace:true,verbosity:0}).promise;
  try {
    assert.equal(pdf.numPages,162);
    const intro = await (await pdf.getPage(17)).getTextContent();
    assert.match(intro.items.map(x=>(x.str || '')+(x.hasEOL?' ':'')).join(''),/Lộc chuyển Kỵ/i);
    const diagram = await (await pdf.getPage(152)).getOperatorList();
    assert.ok(diagram.fnArray.includes(lib.OPS.paintImageXObject) || diagram.fnArray.includes(lib.OPS.paintInlineImageXObject));
  } finally { await pdf.destroy(); }
});


test('PDF Nam phái đúng bản đã lập chỉ mục, mở được bìa, năm chương và trang tham chiếu', async () => {
  const lib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const {default: source} = await import('../web/js/nam-phai-source-data.js');
  const book = BOOKS['nam-phai'];
  const data = new Uint8Array(await readFile(new URL(`../web/docs/${book.file}`, import.meta.url)));
  assert.equal(createHash('sha256').update(data).digest('hex'), source.sha256);
  const pdf = await lib.getDocument({data, isEvalSupported:false, disableFontFace:true, verbosity:0}).promise;
  try {
    assert.equal(pdf.numPages, 1000); assert.equal(pdf.numPages, source.pdfPages);
    const cover = await (await pdf.getPage(1)).getOperatorList();
    assert.ok(cover.fnArray.includes(lib.OPS.paintImageXObject));
    const toc = book.chapters.flatMap(([, entries]) => entries.map(([n]) => n));
    assert.ok(toc.every((n,i) => n > (toc[i-1] || 0) && n <= pdf.numPages));
    for (const [n, heading] of [[11,'LÁ SỐ TỬ VI'], [38,'MƯỜI HAI CUNG'], [87,'DIỆU TINH'],
      [102,'SAO TỬ VI'], [762,'HÓA KỊ'], [855,'LƯU NIÊN ĐẨU QUÂN'], [872,'CÁC BƯỚC SUY LUẬN'],
      [997,'xác định giờ sinh']]) {
      assert.ok(toc.includes(n), `Thiếu mục trang ${n}`);
      const contents = await (await pdf.getPage(n)).getTextContent();
      const text = contents.items.map(x => (x.str || '') + (x.hasEOL ? ' ' : '')).join('').replace(/\s+/g,' ').trim();
      assert.ok(text.startsWith(`${n-10} `) && text.includes(heading), `Sai trang ${n}: ${heading}`);
    }
  } finally { await pdf.destroy(); }
});

test('thêm qua giao diện và mở tài liệu đã lưu trong trình đọc', async () => {
  const calls=[], idb=new IDBFactory(), env=setup(async()=>fakeLib(fakePdf(3),calls),idb);
  try {
    await env.reader.ensureOpen();
    const bytes=new TextEncoder().encode('%PDF-1.7\nfile');
    const input=env.$('#doc-file');
    Object.defineProperty(input,'files',{configurable:true,value:[{name:'moi.pdf',type:'application/pdf',size:bytes.length,arrayBuffer:async()=>bytes.buffer}]});
    input.dispatchEvent(new env.window.Event('change'));
    await waitFor(()=>env.$('#doc-library-list button'));
    env.$('#doc-library-list button').click();
    await waitFor(()=>env.$('#doc-title').textContent==='moi.pdf' && env.$('#doc-canvas-slot canvas'));
    assert.deepEqual([...calls[1].data],[...bytes]);
    assert.equal(env.$('#doc-chapter').disabled,true);
    env.$('#doc-nam-phai').click();
    await waitFor(()=>env.$('#doc-title').textContent.includes('Nam Phái') && env.$('#doc-canvas-slot canvas'));
    assert.equal(env.$('#doc-chapter').disabled,false);
    assert.doesNotMatch(env.$('#doc-library-status').textContent,/moi\.pdf/);
    assert.equal(env.$('#doc-library-list strong').textContent,'moi.pdf');
    env.$('#doc-default').click();
    await waitFor(()=>env.$('#doc-title').textContent.includes('Giáo trình'));
  } finally { env.dom.window.close(); }
});
