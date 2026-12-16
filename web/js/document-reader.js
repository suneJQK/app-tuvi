import { BOOKS, printedPage } from './document-books.js';
import { createDocumentLibrary, createDocumentStore } from './document-library.js';
import { searchable, searchBook } from './nam-phai-source.js';

// Trình đọc PDF chạy cục bộ. Không chạy JavaScript nhúng trong PDF.
const MAX_FILE = 30 * 1024 * 1024;

function withResolvers() {
  if (typeof Promise.withResolvers !== 'function') {
    Promise.withResolvers = function () {
      let resolve, reject;
      const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
      return {promise, resolve, reject};
    };
  }
}

async function defaultLoader() {
  withResolvers();
  const pdfjs = await import('../pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('../pdfjs/worker.mjs', import.meta.url).href;
  return pdfjs;
}

export function createDocumentReader({root = document, loadPdfJs = defaultLoader, windowRef = window} = {}) {
  const el = id => root.querySelector(`#${id}`);
  const docEl = root.ownerDocument || root;
  let pdf = null, loading = null, kind = null, pending = null, library;
  let page = 1, zoom = 1, loadGeneration = 0, renderGeneration = 0, searchGeneration = 0, fileGeneration = 0, renderTask = null;
  const status = message => { el('doc-status').textContent = message; };
  const resetResults = () => { el('doc-results').replaceChildren(); };
  const chapter = el('doc-chapter');
  function setChapters(nextKind) {
    for (const key of Object.keys(BOOKS)) {
      el(`doc-${key}`).setAttribute('aria-current', String(key === nextKind));
    }
    const prompt = docEl.createElement('option');
    prompt.value = ''; prompt.textContent = nextKind === 'local' ? 'Không có mục lục sẵn' : 'Chọn mục';
    chapter.replaceChildren(prompt);
    for (const [title, entries] of BOOKS[nextKind]?.chapters || []) {
      const group = title ? docEl.createElement('optgroup') : chapter;
      if (title) { group.label = title; chapter.append(group); }
      for (const [n, name] of entries) {
        const option = docEl.createElement('option'), printed = printedPage(nextKind, n);
        option.value = String(n);
        option.textContent = `${name} · ${printed ? `tr. ${printed}` : `PDF ${n}`}`;
        group.append(option);
      }
    }
  }
  const update = () => {
    const selected = String(pending?.page ?? page);
    el('doc-page').value = selected;
    el('doc-page').disabled = !pdf;
    el('doc-page').max = String(pdf?.numPages || 1);
    el('doc-total').textContent = `/ ${pdf?.numPages || '—'}`;
    el('doc-prev').disabled = !pdf || page <= 1;
    el('doc-next').disabled = !pdf || page >= pdf.numPages;
    chapter.disabled = !pdf || !BOOKS[kind];
    chapter.value = selected;
    if (chapter.selectedIndex < 0) chapter.selectedIndex = 0;
    el('doc-zoom').textContent = `${Math.round(zoom * 100)}%`;
  };
  const cancelRender = () => { if (renderTask) { try { renderTask.cancel(); } catch {} renderTask = null; } };

  async function showPage(n, reveal = false) {
    if (!pdf) return;
    const value = Number(n);
    if (!Number.isFinite(value) || !Number.isInteger(value)) { status('Số trang không hợp lệ.'); update(); return; }
    const target = Math.min(pdf.numPages, Math.max(1, value));
    if (reveal || target !== page) {
      const viewport = el('doc-viewport');
      viewport.scrollTop = 0; viewport.scrollLeft = 0;
    }
    page = target;
    update();
    const thisPdf = pdf, thisPage = page, generation = ++renderGeneration;
    cancelRender();
    status(`Đang hiển thị trang ${thisPage}…`);
    try {
      const pdfPage = await thisPdf.getPage(thisPage);
      if (generation !== renderGeneration || thisPdf !== pdf) return;
      const viewport = pdfPage.getViewport({scale:1});
      const width = Math.max(220, (el('doc-viewport').clientWidth || 620) - 20);
      if (!(viewport.width > 0 && viewport.height > 0)) throw new Error('Kích thước trang không hợp lệ');
      const fitted = pdfPage.getViewport({scale: width / viewport.width * zoom});
      // Giới hạn bitmap để PDF trang cực lớn không làm cạn bộ nhớ WebView.
      const ratio = Math.min(windowRef.devicePixelRatio || 1, 2, 8192 / fitted.width, 8192 / fitted.height,
        Math.sqrt(20_000_000 / (fitted.width * fitted.height)));
      const canvas = docEl.createElement('canvas');
      canvas.width = Math.ceil(fitted.width * ratio); canvas.height = Math.ceil(fitted.height * ratio);
      canvas.style.width = `${Math.ceil(fitted.width)}px`; canvas.style.height = `${Math.ceil(fitted.height)}px`;
      canvas.setAttribute('aria-label', `Trang PDF ${thisPage}`);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Thiết bị không hỗ trợ vẽ trang PDF');
      renderTask = pdfPage.render({canvasContext:context, viewport:fitted, transform: ratio === 1 ? null : [ratio,0,0,ratio,0,0]});
      await renderTask.promise;
      if (generation !== renderGeneration || thisPdf !== pdf) return;
      renderTask = null;
      el('doc-canvas-slot').replaceChildren(canvas);
      const printed = printedPage(kind, thisPage);
      status(`Trang PDF ${thisPage}/${pdf.numPages}${printed ? ` · trang in khoảng ${printed}` : ''}.`);
      // Chỉ cuộn khi người dùng chọn sách hoặc bấm dẫn trang, sau khi canvas đã có chiều cao.
      if (reveal) el('doc-title').scrollIntoView?.({block:'start'});
    } catch (err) {
      if (generation !== renderGeneration || err?.name === 'RenderingCancelledException') return;
      status(`Không hiển thị được trang: ${err.message || err}`);
    }
  }

  async function openDocument(source, title, request) {
    const gen = ++loadGeneration; ++searchGeneration; ++renderGeneration;
    cancelRender(); resetResults();
    const previousLoading = loading, previousPdf = pdf;
    loading = null; pdf = null; kind = null; pending = request;
    page = 1; zoom = 1;
    el('doc-search').value = '';
    el('doc-title').textContent = title; el('doc-canvas-slot').replaceChildren();
    setChapters(request.kind); update();
    status('Đang mở tài liệu PDF…');
    if (previousLoading) { try { await previousLoading.destroy(); } catch {} }
    if (previousPdf) { try { await previousPdf.destroy(); } catch {} }
    if (gen !== loadGeneration) return;
    try {
      const lib = await loadPdfJs();
      if (gen !== loadGeneration) return;
      const asset = new URL('../pdfjs/', import.meta.url);
      loading = lib.getDocument({...source, cMapUrl:new URL('cmaps/',asset).href, cMapPacked:true,
        standardFontDataUrl:new URL('standard_fonts/',asset).href, isEvalSupported:false});
      const doc = await loading.promise;
      if (gen !== loadGeneration) { await doc.destroy(); return; }
      const latest = pending;
      loading = null; pdf = doc; kind = latest.kind; pending = null;
      await showPage(latest.page, latest.reveal);
    } catch (err) {
      if (gen !== loadGeneration) return;
      loading = null; pending = null; kind = null; setChapters(null); update();
      status(`Không mở được PDF: ${err.message || err}. Hãy thử lại hoặc chọn file khác.`);
    }
  }

  function openBuiltIn(nextKind, n = 1, reveal = true) {
    library?.cancelPending();
    ++fileGeneration;
    if (kind === nextKind && pdf) return showPage(n, reveal);
    const request = {kind:nextKind, page:n, reveal};
    if (pending?.kind === nextKind) { pending = request; update(); return Promise.resolve(); }
    const url = new URL(`docs/${BOOKS[nextKind].file}`, docEl.baseURI).href;
    return openDocument({url}, el(`doc-${nextKind}-name`).textContent, request);
  }
  const openDefault = n => openBuiltIn('default', n);
  const openNamPhai = n => openBuiltIn('nam-phai', n);
  function ensureOpen(n, book) {
    if (book === 'nam-phai') return openNamPhai(n);
    if (n != null) return openDefault(n);
    if (pdf || pending) return Promise.resolve();
    return openBuiltIn('default', 1, false);
  }

  async function openFile(file) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') { status('Vui lòng chọn file PDF.'); return; }
    if (file.size > MAX_FILE) { status('PDF quá lớn. Vui lòng chọn file không quá 30 MB.'); return; }
    const gen = ++fileGeneration;
    try {
      const bytes = await file.arrayBuffer();
      if (gen !== fileGeneration) return;
      await openDocument({data:new Uint8Array(bytes)}, file.name, {kind:'local', page:1});
    } catch (err) { if (gen === fileGeneration) status(`Không đọc được file: ${err.message || err}`); }
  }

  async function search() {
    if (!pdf) { status('Hãy mở tài liệu trước khi tìm.'); return; }
    const gen = ++searchGeneration, current = pdf;
    const active = () => gen === searchGeneration && current === pdf;
    resetResults();
    const query = searchable(el('doc-search').value);
    if (!query) { status('Nhập từ khóa để tìm.'); return; }

    let found;
    if (kind === 'nam-phai') {
      // Dùng chung lớp chữ với Cách cục, không phải mở lần lượt 1.000 trang PDF.
      status('Đang tìm trong sách Nam phái…');
      let book;
      try { book = (await import('./nam-phai-page-data.js')).default; }
      catch { /* Nếu thiếu chỉ mục, vẫn tìm được bằng PDF.js bên dưới. */ }
      if (!active()) return;
      if (book?.pages?.length === current.numPages) {
        const result = searchBook(book, query);
        if (result.error) { status(result.error); return; }
        found = result.pages.map(p => p.page);
      }
    }
    if (!found) {
      found = [];
      for (let n = 1; n <= current.numPages; n++) {
        status(`Đang tìm trang ${n}/${current.numPages}…`);
        try {
          const p = await current.getPage(n), contents = await p.getTextContent();
          if (!active()) return;
          if (searchable(contents.items.map(item => (item.str || '') + (item.hasEOL ? ' ' : '')).join('')).includes(query)) found.push(n);
        } catch {
          if (active()) status(`Không đọc được chữ ở trang ${n}; kết quả tìm kiếm chưa đầy đủ.`);
          return;
        }
      }
    }
    const buttons = docEl.createDocumentFragment();
    for (const n of found) {
      const btn = docEl.createElement('button'); btn.type = 'button'; btn.className = 'btn small-btn';
      btn.textContent = `Trang ${n}`; btn.addEventListener('click', () => { void showPage(n); });
      buttons.append(btn);
    }
    el('doc-results').replaceChildren(buttons);
    status(found.length ? `Tìm thấy ${found.length} trang. Chọn một trang để mở.` : 'Không tìm thấy chữ phù hợp. Hình ảnh trong PDF chưa được nhận dạng chữ.');
  }

  el('doc-default').addEventListener('click', () => { void openDefault(); });
  el('doc-nam-phai').addEventListener('click', () => { void openNamPhai(); });
  chapter.addEventListener('change', e => { if (e.target.value) void showPage(Number(e.target.value)); });
  el('doc-prev').addEventListener('click', () => { void showPage(page - 1); });
  el('doc-next').addEventListener('click', () => { void showPage(page + 1); });
  el('doc-page').addEventListener('change', e => { void showPage(e.target.value); });
  el('doc-zoom-in').addEventListener('click', () => { zoom = Math.min(3, Math.round((zoom + 0.25) * 100) / 100); void showPage(page); });
  el('doc-zoom-out').addEventListener('click', () => { zoom = Math.max(0.5, Math.round((zoom - 0.25) * 100) / 100); void showPage(page); });
  el('doc-search-form').addEventListener('submit', e => { e.preventDefault(); void search(); });
  el('doc-cancel-search').addEventListener('click', () => { ++searchGeneration; status('Đã dừng tìm kiếm.'); });
  update();
  library = createDocumentLibrary({root, store:createDocumentStore(windowRef.indexedDB), reader:{openFile},
    confirmDelete: message => windowRef.confirm(message)});
  return {ensureOpen, openDefault, openNamPhai, openFile, showPage, search, library};
}
