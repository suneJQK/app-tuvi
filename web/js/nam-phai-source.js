// Trích dẫn là văn bản của tài liệu, không khẳng định mọi câu đều áp dụng lá số.
const escape = s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const normalize = s => String(s || '').normalize('NFC').trim().toLocaleLowerCase('vi-VN').replace(/kị/g,'kỵ').replace(/tị/g,'tỵ').replace(/thiên riêu/g,'thiên diêu').replace(/thiên hỷ/g,'thiên hỉ');
const houseKey = s => {
  const key = normalize(s);
  return key === 'bộc dịch' || key === 'giao hữu' ? 'nô bộc' : key;
};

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
    ${sections.length ? sections.map(e=>`${e.note ? `<p class="hint">${escape(e.note)}</p>` : ''}<p class="hint">${escape(e.heading)}</p>${e.pages.map(p=>`<details class="source-page"><summary>Trang PDF ${escape(p.page)} · trang sách ${escape(p.page-10)}</summary><pre>${escape(p.text)}</pre></details>`).join('')}`).join('') : '<p class="hint">Chưa lập chỉ mục tin cậy cho sao ở cung này; hãy tra PDF gốc. Không suy diễn từ nội dung sao khác.</p>'}</section>`).join('')}</div>`;
}

const cached = new WeakMap();
const searchable = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi, m=>m==='Đ'?'D':'d').toLowerCase().replace(/\s+/g,' ').trim();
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
  return `<p class="hint">Có ${result.pages.length} trang chứa từ khóa; đang xem ${start+1}–${end}. Đây là kết quả tìm chữ, <b>không phải</b> kết quả đã khớp điều kiện lá số.</p>${result.pages.slice(start,end).map(p=>`<details class="source-page"><summary>Trang PDF ${p.page}${p.page>=11 ? ` · trang sách khoảng ${p.page-10}` : ''}</summary><pre>${escape(p.text)}</pre></details>`).join('')}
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
    const itemStart=new RegExp(`^\\s*${level}\\.\\d{1,2}(?![.\\d])\\s+(.+)`);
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
          const heading=match[1].split(':')[0].trim();
          current={star, heading, page, pages:[]}; out.push(current);
        }
        addLine(page,line);
      }
    }
  }
  catalogCache.set(corpus,out);
  return out;
}
export function searchCachCatalog(corpus,query='') {
  const q=searchable(query);
  return indexCachSections(corpus).filter(e=>!q || searchable(`${e.heading} ${e.star}`).includes(q));
}
export function renderCachCatalog(items,offset=0,size=20) {
  if (!items.length) return '<p class="hint">Không thấy mục theo tên; thử tìm trong lớp chữ toàn sách bên dưới.</p>';
  const start=Math.max(0,Math.min(offset,Math.floor((items.length-1)/size)*size));
  const end=Math.min(start+size,items.length);
  return `<p class="hint">${items.length} mục đánh số tìm thấy · hiển thị ${start+1}–${end}. Đây là chỉ mục tự trích của các chương cách cục, không phải các cách đã khớp lá số; sách còn có nội dung ngoài các mục này. Nhiều mục chỉ dẫn đến chương khác hoặc có điều kiện gia giảm; cần đối chiếu PDF gốc.</p>${items.slice(start,end).map(e=>`<details class="source-page"><summary>${escape(e.heading)} · ${escape(e.star)} · PDF ${e.page}</summary>${e.star==='Thái Âm'?'<p class="hint">Tiêu đề sách ghi Thiên Phủ, nhưng mục nằm trong chương Thái Âm; cần đối chiếu.</p>':''}${e.pages.map(p=>`<p class="hint">Trang PDF ${p.page}</p><pre>${escape(p.text)}</pre>`).join('')}</details>`).join('')}<div class="doc-toolbar"><button type="button" class="btn small-btn" data-cach-offset="${Math.max(0,start-size)}" ${start===0?'disabled':''}>← Trước</button><button type="button" class="btn small-btn" data-cach-offset="${end}" ${end>=items.length?'disabled':''}>Tiếp →</button></div>`;
}
