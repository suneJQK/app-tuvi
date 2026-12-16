// Tài liệu do người dùng thêm được lưu trên thiết bị, không gửi lên máy chủ.
const MAX_FILE = 30 * 1024 * 1024;

export function createDocumentStore(indexedDB) {
  let connection;
  function db() {
    if (!connection) connection = new Promise((resolve, reject) => {
      if (!indexedDB) { reject(new Error('Thiết bị không hỗ trợ lưu tài liệu')); return; }
      let blocked = false;
      const request = indexedDB.open('tuvi-document-library', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('documents', {keyPath:'id', autoIncrement:true});
        request.result.createObjectStore('contents');
      };
      request.onsuccess = () => {
        const database = request.result;
        if (blocked) { database.close(); return; }
        database.onversionchange = () => { database.close(); connection = null; };
        resolve(database);
      };
      request.onerror = () => reject(request.error || new Error('Không mở được bộ nhớ'));
      request.onblocked = () => { blocked = true; reject(new Error('Bộ nhớ đang được sử dụng ở cửa sổ khác')); };
    }).catch(error => { connection = null; throw error; });
    return connection;
  }
  async function transaction(stores, mode, run) {
    const database = await db();
    return new Promise((resolve, reject) => {
      let tx, result;
      try { tx = database.transaction(stores, mode); result = run(tx); }
      catch (error) { if (tx) { try { tx.abort(); } catch {} } reject(error); return; }
      tx.oncomplete = () => resolve(typeof result === 'function' ? result() : result);
      tx.onerror = () => reject(tx.error || new Error('Không truy cập được bộ nhớ'));
      tx.onabort = () => reject(tx.error || new Error('Thao tác lưu bị hủy'));
    });
  }
  return {
    list: () => transaction(['documents'], 'readonly', tx => {
      const request = tx.objectStore('documents').getAll();
      return () => request.result.sort((a,b) => b.id - a.id);
    }),
    get: id => transaction(['documents','contents'], 'readonly', tx => {
      const meta = tx.objectStore('documents').get(id), data = tx.objectStore('contents').get(id);
      return () => meta.result && data.result ? {...meta.result, data:data.result} : null;
    }),
    add: (name, bytes) => transaction(['documents','contents'], 'readwrite', tx => {
      const request = tx.objectStore('documents').add({name, size:bytes.byteLength, added:Date.now()});
      request.onsuccess = () => tx.objectStore('contents').add(bytes, request.result);
      return () => request.result;
    }),
    remove: id => transaction(['documents','contents'], 'readwrite', tx => {
      tx.objectStore('documents').delete(id); tx.objectStore('contents').delete(id);
    }),
  };
}

export function createDocumentLibrary({root, store, reader, confirmDelete}) {
  const el = id => root.querySelector(`#${id}`);
  const doc = root.ownerDocument || root;
  let selection = 0, refreshGeneration = 0, busy = false, selectionMessage = false;
  const message = (text, forSelection = false) => {
    selectionMessage = forSelection;
    el('doc-library-status').textContent = text;
  };
  const fileInput = el('doc-file');
  const cancelPending = () => {
    ++selection;
    // Khi chuyển sang sách có sẵn, bỏ tên file vừa chọn nhưng giữ thông báo lưu trữ.
    if (selectionMessage) message('');
  };
  async function refresh() {
    const gen = ++refreshGeneration;
    try {
      const records = await store.list();
      if (gen !== refreshGeneration) return;
      const list = el('doc-library-list'); list.replaceChildren();
      if (!records.length) {
        const item = doc.createElement('li'); item.className = 'doc-library-empty';
        item.textContent = 'Chưa có tài liệu tự thêm.'; list.append(item); return;
      }
      for (const record of records) {
        const item = doc.createElement('li'); item.className = 'doc-library-item';
        const info = doc.createElement('div'); info.className = 'doc-library-info';
        const title = doc.createElement('strong'); title.textContent = record.name;
        const size = doc.createElement('span'); size.textContent = `${(record.size / (1024*1024)).toFixed(2)} MB`;
        info.append(title, size);
        const actions = doc.createElement('div'); actions.className = 'doc-library-actions';
        const open = doc.createElement('button'); open.type = 'button'; open.className = 'btn small-btn';
        open.textContent = 'Mở'; open.setAttribute('aria-label', `Mở ${record.name}`);
        open.addEventListener('click', async () => {
          const gen = ++selection; message(`Đang mở ${record.name}…`, true);
          try {
            const saved = await store.get(record.id);
            if (gen !== selection) return;
            if (!saved) throw new Error('Tài liệu không còn trong danh sách');
            await reader.openFile({name:saved.name, type:'application/pdf', size:saved.size,
              arrayBuffer:async () => saved.data.slice(0)});
            if (gen === selection) message(`Đã chọn: ${saved.name}`, true);
          } catch (error) { if (gen === selection) message(`Không mở được tài liệu: ${error.message || error}`); }
        });
        const remove = doc.createElement('button'); remove.type = 'button'; remove.className = 'btn small-btn';
        remove.textContent = 'Xóa'; remove.setAttribute('aria-label', `Xóa ${record.name}`);
        remove.addEventListener('click', async () => {
          if (!confirmDelete(`Xóa “${record.name}” khỏi danh sách trên thiết bị?`)) return;
          remove.disabled = true;
          try { await store.remove(record.id); cancelPending(); message(`Đã xóa ${record.name}. Nếu tài liệu đang mở, bản xem sẽ còn đến khi đổi tài liệu.`); await refresh(); }
          catch (error) { remove.disabled = false; message(`Không xóa được tài liệu: ${error.message || error}`); }
        });
        actions.append(open, remove); item.append(info, actions); list.append(item);
      }
    } catch (error) { if (gen === refreshGeneration) message(`Không tải được danh sách: ${error.message || error}`); }
  }
  async function addFile(file) {
    if (!file || busy) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') { message('Vui lòng chọn file PDF.'); return; }
    if (file.size > MAX_FILE) { message('PDF quá lớn. Vui lòng chọn file không quá 30 MB.'); return; }
    busy = true; fileInput.disabled = true; message('Đang thêm tài liệu…');
    try {
      const bytes = await file.arrayBuffer();
      if (bytes.byteLength > MAX_FILE) throw new Error('PDF quá lớn (tối đa 30 MB)');
      // Cho phép phần mở đầu trước header theo chuẩn PDF, nhưng không nhận file tùy ý.
      const header = new TextDecoder('latin1').decode(bytes.slice(0, 1024));
      if (!header.includes('%PDF-')) throw new Error('File không có định dạng PDF hợp lệ');
      await store.add(file.name, bytes);
      message(`Đã thêm ${file.name}. Chọn Mở trong danh sách để đọc.`);
      await refresh();
    } catch (error) {
      message(`Không thêm được tài liệu: ${error.name === 'QuotaExceededError' ? 'thiết bị hết dung lượng lưu trữ' : (error.message || error)}`);
    } finally { busy = false; fileInput.disabled = false; }
  }
  fileInput.addEventListener('change', event => {
    const file = event.target.files?.[0]; event.target.value = ''; void addFile(file);
  });
  void refresh();
  return {refresh, addFile, cancelPending};
}
