import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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
    env.$('#doc-default').click();
    await waitFor(()=>env.$('#doc-title').textContent.includes('Giáo trình'));
  } finally { env.dom.window.close(); }
});
