import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { IDBFactory } from 'fake-indexeddb';
import { createDocumentStore, createDocumentLibrary } from '../web/js/document-library.js';

const html = await readFile(new URL('../web/index.html', import.meta.url), 'utf8');
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const waitFor = async fn => { for (let i=0;i<100;i++) { if (fn()) return; await tick(); } throw new Error('Hết thời gian chờ'); };
const bytes = new TextEncoder().encode('%PDF-1.7\nmock');
const file = (name='test.pdf') => ({name, type:'application/pdf', size:bytes.length, arrayBuffer:async()=>bytes.slice().buffer});
function setup(store, openFile = async()=>{}, confirmDelete=()=>true) {
  const dom = new JSDOM(html, {url:'https://example.test/'});
  const $ = sel => dom.window.document.querySelector(sel);
  const library = createDocumentLibrary({root:dom.window.document, store, reader:{openFile}, confirmDelete});
  return {dom, $, library};
}

test('IndexedDB lưu metadata riêng nội dung; mở lại và xóa qua phiên mới', async () => {
  const idb = new IDBFactory(), first=createDocumentStore(idb), second=createDocumentStore(idb);
  const id=await first.add('tài liệu.pdf',bytes.slice().buffer);
  const list=await second.list();
  assert.equal(list.length,1); assert.equal(list[0].name,'tài liệu.pdf');
  assert.equal(list[0].data,undefined); assert.deepEqual([...new Uint8Array((await second.get(id)).data)],[...bytes]);
  await second.remove(id); assert.deepEqual(await first.list(),[]); assert.equal(await first.get(id),null);
});

test('danh sách thêm, mở lại sau reload, xác nhận xóa và an toàn tên file', async () => {
  const idb=new IDBFactory(); let opened, allowDelete=false;
  const first=setup(createDocumentStore(idb));
  try {
    await first.library.addFile(file('<script>x</script>.pdf'));
    assert.match(first.$('#doc-library-status').textContent,/Đã thêm/);
    assert.equal(first.$('#doc-library-list strong').textContent,'<script>x</script>.pdf');
    assert.equal(first.$('#doc-library-list script'),null);
  } finally { first.dom.window.close(); }
  const second=setup(createDocumentStore(idb), async f=>{opened=f;}, ()=>allowDelete);
  try {
    await waitFor(()=>second.$('#doc-library-list button'));
    second.$('#doc-library-list button').click(); await waitFor(()=>opened);
    assert.equal(opened.name,'<script>x</script>.pdf');
    assert.deepEqual([...new Uint8Array(await opened.arrayBuffer())],[...bytes]);
    const remove=second.$('#doc-library-list button:nth-child(2)');
    remove.click(); await tick(); assert.equal((await createDocumentStore(idb).list()).length,1);
    allowDelete=true; remove.click(); await waitFor(()=>second.$('#doc-library-empty') || second.$('.doc-library-empty'));
    assert.equal((await createDocumentStore(idb).list()).length,0);
    assert.ok(second.$('#doc-default'));
  } finally { second.dom.window.close(); }
});

test('từ chối file sai loại, giả PDF, quá lớn và báo lỗi khi bộ nhớ đầy', async () => {
  const idb=new IDBFactory(), store=createDocumentStore(idb), env=setup(store);
  try {
    await env.library.addFile({name:'x.txt',type:'text/plain',size:1}); assert.match(env.$('#doc-library-status').textContent,/chọn file PDF/);
    await env.library.addFile({name:'x.pdf',size:31*1024*1024}); assert.match(env.$('#doc-library-status').textContent,/quá lớn/);
    await env.library.addFile({name:'x.pdf',size:3,arrayBuffer:async()=>new TextEncoder().encode('not PDF').buffer}); assert.match(env.$('#doc-library-status').textContent,/không có định dạng/);
    assert.equal((await store.list()).length,0);
  } finally { env.dom.window.close(); }
  const full=setup({list:async()=>[],add:async()=>{throw Object.assign(new Error('quota'),{name:'QuotaExceededError'});}});
  try { await full.library.addFile(file()); assert.match(full.$('#doc-library-status').textContent,/hết dung lượng/); }
  finally { full.dom.window.close(); }
});

test('khi IndexedDB không khả dụng vẫn báo lỗi rõ ràng', async () => {
  const env=setup(createDocumentStore(undefined));
  try {
    await waitFor(()=>/Không tải được danh sách/.test(env.$('#doc-library-status').textContent));
    await env.library.addFile(file()); assert.match(env.$('#doc-library-status').textContent,/Không thêm được/);
  } finally { env.dom.window.close(); }
});

test('hủy yêu cầu mở chậm khi chuyển sang tài liệu khác', async () => {
  let resolveGet, opened=false;
  const record={id:1,name:'a.pdf',size:20};
  const env=setup({list:async()=>[record], get:()=>new Promise(resolve=>{resolveGet=resolve;})},async()=>{opened=true;});
  try {
    await waitFor(()=>env.$('#doc-library-list button'));
    env.$('#doc-library-list button').click(); await waitFor(()=>resolveGet);
    env.library.cancelPending(); resolveGet({...record,data:bytes.buffer}); await tick();
    assert.equal(opened,false);
  } finally { env.dom.window.close(); }
});
