import { printedPage } from './document-books.js';
import { MANUAL, NAM_PHAI_RULES } from './nam-phai-catalog.js';

// Trích dẫn là văn bản của tài liệu, không khẳng định mọi câu đều áp dụng lá số.
const escape = s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const normalize = s => String(s || '').normalize('NFC').trim().toLocaleLowerCase('vi-VN').replace(/kị/g,'kỵ').replace(/tị/g,'tỵ').replace(/thiên riêu/g,'thiên diêu').replace(/thiên hỷ/g,'thiên hỉ');
const houseKey = s => {
  const key = normalize(s);
  return key === 'bộc dịch' || key === 'giao hữu' ? 'nô bộc' : key;
};

export function namPhaiPageLink(page, label = `PDF ${page}`) {
  const n = Number(page);
  if (!Number.isInteger(n) || n < 1 || n > 1000) return escape(label);
  return `<button type="button" class="doc-page-link" data-doc-book="nam-phai" data-doc-page="${n}" aria-label="Mở trang PDF ${n} · Tử Vi Nam Phái">${escape(label)}</button>`;
}

// Liên kết các dẫn trang trong ghi chú của ứng dụng, như “PDF 101, 411, 880–881”.
// Không sửa nguyên văn trích từ sách.
export function renderNamPhaiNote(text) {
  return escape(text).replace(/\bPDF \d+(?:(?:, |–| và )\d+)*/g, refs =>
    refs.replace(/(?:PDF )?(\d+)/g, (label, page) => namPhaiPageLink(page, label)));
}

function sourcePage({page, text}) {
  const printed = printedPage('nam-phai', page);
  return `<details class="source-page"><summary>Trang PDF ${escape(page)}${printed ? ` · trang sách ${printed}` : ''}</summary>
    ${namPhaiPageLink(page, `Mở trang PDF ${page}`)}<pre>${escape(text)}</pre></details>`;
}

export function sectionsForStar(star, corpus) {
  if (!star || !Array.isArray(star.cung) || !Array.isArray(corpus?.entries)) return [];
  return star.cung.map(position => ({
    position,
    sections: corpus.entries.filter(e => normalize(e.star) === normalize(star.ten) && houseKey(e.house) === houseKey(position.cung)),
  }));
}

export function renderStarSource(star, corpus) {
  const locations = sectionsForStar(star,corpus);
  if (!locations.length) return '<p class="hint">Không có vị trí sao để tra cứu.</p>';
  return `<div class="star-source"><p class="hint">Nguồn: ${escape(corpus.title)}. Đây là đoạn sách theo tên sao và cung, không phải tất cả điều kiện trong đoạn đều khớp lá số. Nội dung trích tự động có thể sai chữ hoặc mang quan điểm cổ; hãy đối chiếu trang gốc.</p>${locations.map(({position,sections})=>`
    <section><b>${escape(star.ten)} · ${escape(position.cung)} (${escape(position.dia_chi)})</b>
    ${sections.length ? sections.map(e=>`${e.note ? `<p class="hint">${escape(e.note)}</p>` : ''}<p class="hint">${escape(e.heading)}</p>${e.pages.map(sourcePage).join('')}`).join('') : '<p class="hint">Chưa lập chỉ mục tin cậy cho sao ở cung này; hãy tra PDF gốc. Không suy diễn từ nội dung sao khác.</p>'}</section>`).join('')}</div>`;
}

const cached = new WeakMap();
export const searchable = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi, m=>m==='Đ'?'D':'d').toLowerCase().replace(/\s+/g,' ').trim();
export function searchBook(corpus, query) {
  const q=searchable(query);
  if (q.length < 2) return {pages:[], error:'Nhập ít nhất 2 ký tự để tìm trong sách.'};
  if (!Array.isArray(corpus?.pages)) return {pages:[], error:'Không nạp được dữ liệu sách.'};
  let index=cached.get(corpus);
  if (!index) { index=corpus.pages.map(searchable); cached.set(corpus,index); }
  const pages=[];
  for (let i=0;i<index.length;i++) if (index[i].includes(q)) pages.push({page:i+1,text:corpus.pages[i]});
  return {pages,error:''};
}
export function renderBookResults(result, offset=0, size=10) {
  if (result.error) return `<p class="hint">${escape(result.error)}</p>`;
  if (!result.pages.length) return '<p class="hint">Không thấy chữ phù hợp trong lớp chữ trích xuất; trang ảnh chưa được OCR.</p>';
  const start=Math.max(0,Math.min(offset,Math.floor((result.pages.length-1)/size)*size));
  const end=Math.min(start+size,result.pages.length);
  return `<p class="hint">Có ${result.pages.length} trang chứa từ khóa; đang xem ${start+1}–${end}. Đây là kết quả tìm chữ, <b>không phải</b> kết quả đã khớp điều kiện lá số.</p>${result.pages.slice(start,end).map(sourcePage).join('')}
    <div class="doc-toolbar"><button type="button" class="btn small-btn" data-book-offset="${Math.max(0,start-size)}" ${start===0?'disabled':''}>← Trước</button><button type="button" class="btn small-btn" data-book-offset="${end}" ${end>=result.pages.length?'disabled':''}>Tiếp →</button></div>`;
}

// Chỉ lập chỉ mục các mục được sách đánh số trong những chương cách cục.
// Số trang và tên chương được đối chiếu theo bản PDF có SHA-256 trong extractor.
const CACH_SECTIONS = [
  [103,4,'Tử Vi'],[151,4,'Thiên Cơ'],[194,4,'Thái Dương'],[233,4,'Vũ Khúc'],
  [270,4,'Thiên Đồng'],[302,4,'Liêm Trinh'],[342,4,'Thiên Phủ'],[372,4,'Thái Âm'],
  [408,4,'Tham Lang'],[447,4,'Cự Môn'],[484,4,'Thiên Tướng'],[513,4,'Thiên Lương'],
  [549,4,'Thất Sát'],[584,4,'Phá Quân'],[618,5,'Văn Xương'],[631,5,'Văn Khúc'],
  [641,5,'Tả Phù'],[648,5,'Hữu Bật'],[655,5,'Thiên Khôi'],[660,5,'Thiên Việt'],
  [665,5,'Kình Dương'],[677,5,'Đà La'],[685,5,'Hỏa Tinh'],[694,5,'Linh Tinh'],
  [703,5,'Thiên Không'],[709,5,'Địa Kiếp'],[713,5,'Lộc Tồn'],[724,4,'Thiên Mã'],
  [730,4,'Hóa Lộc'],[745,4,'Hóa Quyền'],[753,4,'Hóa Khoa'],[763,5,'Hóa Kỵ'],
];
const catalogCache = new WeakMap();
export function indexCachSections(corpus) {
  if (!Array.isArray(corpus?.pages) || corpus.pages.length !== 1000) return [];
  if (catalogCache.has(corpus)) return catalogCache.get(corpus);
  const out=[];
  for (const [start,level,star] of CACH_SECTIONS) {
    // Giới hạn phạm vi ngay trước chương tiếp theo: tránh lẫn mục của chương khác.
    const nextStart = CACH_SECTIONS.find(([page])=>page>start)?.[0] || 779;
    let active=false, done=false, current=null;
    const itemStart=new RegExp(`^\\s*(${level}\\.\\d{1,2})(?![.\\d])\\s+(.+)`);
    const endStart=new RegExp(`^\\s*${level+1}\\.\\s+`);
    const sectionStart=new RegExp(`^\\s*${level}\\.\\s+`);
    const addLine=(page,line)=>{
      if (!current) return;
      let chunk=current.pages[current.pages.length-1];
      if (!chunk || chunk.page!==page) { chunk={page,text:''}; current.pages.push(chunk); }
      chunk.text += (chunk.text?'\n':'')+line;
    };
    for (let page=start;page<nextStart && !done;page++) {
      for (const line of corpus.pages[page-1].split('\n')) {
        if (!active) { if (sectionStart.test(line)) active=true; else continue; }
        else if (endStart.test(line)) { done=true; break; }
        const match=line.match(itemStart);
        if (match) {
          const heading=match[2].split(':')[0].trim();
          current={key:`${page}/${match[1]}`, star, heading, page, pages:[]}; out.push(current);
        }
        addLine(page,line);
      }
    }
  }
  catalogCache.set(corpus,out);
  return out;
}

// Một mục có thể dẫn lại mục khác, hoặc nêu hai cách (Thất Sát 4.1).
// Móc nối bằng trang/số mục, giữ nguyên văn bản trích và chỉ nạp sách khi tra cứu.
const statusOf = t => t.reason ? 'manual' : t.limitation ? 'structure' : 'auto';
const bySection = new Map();
const outside = [];
for (const target of [...NAM_PHAI_RULES.values(), ...MANUAL]) {
  if (!target.key) outside.push(target);
  else for (const key of [target.key, ...(target.related || [])]) {
    if (!bySection.has(key)) bySection.set(key, []);
    bySection.get(key).push(target);
  }
}
const pointers = new Map([
  ['695/5.3', 'Dẫn chung tới các cách của Hỏa Tinh (PDF 685), không nêu thêm một cách riêng.'],
]);

function supplementEntry(target, corpus) {
  const {name, pdfPage, star} = target;
  // Các định nghĩa bị ngắt trang: đưa cả phần trước/sau vào bản tra cứu.
  const range = {51:[50,51], 484:[483,484], 641:[641,642], 929:[929,930]}[pdfPage] || [pdfPage];
  return {heading:name, star, page:pdfPage, targets:[target], supplement:true,
    pages:range.map(page => ({page, text:corpus.pages[page-1]}))};
}

export function searchCachCatalog(corpus, query='', scope='all') {
  const sections = indexCachSections(corpus);
  if (!sections.length) return [];
  const numbered = sections.map(e => ({...e, targets:bySection.get(e.key) || [], pointer:pointers.get(e.key)}));
  const extras = outside.map(t => supplementEntry(t,corpus));
  let entries = [...numbered, ...extras];
  if (scope==='numbered') entries = numbered;
  if (scope==='extra') entries = extras;
  if (['auto','structure','manual'].includes(scope)) {
    // Một dòng cho mỗi cách. Giữ chương sao của các mục dẫn lại để người
    // tra theo tên chương vẫn tìm được cả khi lọc bỏ các dòng trùng.
    const sources = new Map(sections.map(e => [e.key,e]));
    entries = entries.flatMap(e => e.targets
      .filter(t => scope===statusOf(t) && t.key===e.key)
      .map(t => ({...e, heading:t.name, targets:[t], unique:true,
        related:(t.related || []).map(key => sources.get(key)).filter(Boolean)})));
  }
  const q = catalogText(query);
  if (!q) return entries;
  return entries.filter(e => [e.heading, e.star, ...e.targets.flatMap(t => [t.name,t.alias]),
    ...(e.related || []).flatMap(r => [r.star,r.heading])].some(label => catalogText(label).includes(q)));
}

// Chấp nhận cả “Sát, Phá, Lang cách” lẫn “sat pha lang”. Không bỏ dấu
// câu ở bộ tìm toàn văn: đó là phép tra chữ gốc, không phải tra tên cách.
function catalogText(value) {
  return searchable(value).replace(/[^a-z0-9]+/g,' ').trim().replace(/ cach$/,'');
}

function catalogRow(e) {
  const targets = e.targets || bySection.get(e.key) || [];
  const pointer = e.pointer || pointers.get(e.key);
  const linked = targets.length && targets.every(t => t.key!==e.key);
  const manual = targets.some(t => t.reason);
  const limited = targets.some(t => t.limitation);
  const label = pointer || linked ? 'Dẫn chiếu' : manual ? 'Tra thủ công' : limited ? 'Chỉ cấu trúc' :
    targets.length ? 'Có nhánh tự xét' : 'Chưa phân loại';
  const explanation = targets.map(t => {
    const mainPage = parseInt(t.key,10);
    const ref = t.key && t.key!==e.key ? ` · ${namPhaiPageLink(mainPage, `xem mục chính PDF ${mainPage}`)}` : '';
    return `<p class="hint"><b>${escape(t.name)}</b>${t.alias ? ` · ${renderNamPhaiNote(t.alias)}` : ''}${ref}</p>
      ${t.reason || t.limitation ? `<p class="hint">${renderNamPhaiNote(t.reason || t.limitation)}</p>` : ''}`;
  }).join('');
  return `<details class="source-page"><summary><span class="cach-tag${manual || limited ? ' tag-review' : ''}">${label}</span> ${escape(e.heading)} · ${escape(e.star)} · PDF ${escape(e.page)}</summary>
    ${explanation}${pointer ? `<p class="hint">${renderNamPhaiNote(pointer)}</p>` : ''}
    ${e.related?.length ? `<p class="hint">Cũng gặp ở: ${e.related.map(r => namPhaiPageLink(r.page, `${r.star} · PDF ${r.page}`)).join('; ')}.</p>` : ''}
    ${e.star==='Thái Âm' && !e.supplement ? '<p class="hint">Tiêu đề sách ghi Thiên Phủ, nhưng mục nằm trong chương Thái Âm; cần đối chiếu.</p>' : ''}
    ${e.pages.map(p=>`${namPhaiPageLink(p.page, `Mở trang PDF ${p.page}`)}<pre>${escape(p.text)}</pre>`).join('')}</details>`;
}
function catalogOverview(items) {
  if (items[0].unique) return '';
  const targets = new Set(items.flatMap(e => e.targets || bySection.get(e.key) || []));
  if (!targets.size) return '';
  const counts = {auto:0, structure:0, manual:0};
  for (const target of targets) counts[statusOf(target)]++;
  return `<p class="hint">Sau khi gộp các mục dẫn lại: <b>${counts.auto}</b> cách có nhánh tự xét · <b>${counts.structure}</b> chỉ xét cấu trúc · <b>${counts.manual}</b> cần tra thủ công.</p>`;
}

export function renderCachCatalog(items,offset=0,size=20) {
  if (!items.length) return '<p class="hint">Không thấy mục phù hợp; thử đổi bộ lọc hoặc tìm trong lớp chữ toàn sách.</p>';
  const start=Math.max(0,Math.min(offset,Math.floor((items.length-1)/size)*size));
  const end=Math.min(start+size,items.length);
  const extra = items.filter(e=>e.supplement).length;
  const count = items[0].unique ? `${items.length} mục không lặp` :
    [items.length>extra && `${items.length-extra} mục đánh số`, extra && `${extra} mục bổ sung`].filter(Boolean).join(' · ');
  return `<p class="hint">${count} · hiển thị ${start+1}–${end}. Đây là mục tra cứu, không phải các cách đã khớp lá số. Mở từng mục để xem tên khác, giới hạn và trang nguồn.</p>
    ${catalogOverview(items)}
    ${items.slice(start,end).map(catalogRow).join('')}
    <div class="doc-toolbar"><button type="button" class="btn small-btn" data-cach-offset="${Math.max(0,start-size)}" ${start===0?'disabled':''}>← Trước</button><button type="button" class="btn small-btn" data-cach-offset="${end}" ${end>=items.length?'disabled':''}>Tiếp →</button></div>`;
}
