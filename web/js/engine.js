// Nạp engine an sao Python (tuvi_engine) vào trình duyệt / WebView bằng Pyodide.
// Engine chạy hoàn toàn trên máy: không cần server, không cần internet sau khi cài APK.

/**
 * @param {object} opts
 * @param {Function} opts.loadPyodide  hàm loadPyodide (global từ pyodide.js, hoặc import trong test)
 * @param {string}   opts.indexURL     thư mục chứa runtime Pyodide (có đuôi /)
 * @param {object}   opts.bundle       { "tuvi_engine/...py": "<nội dung>", ... }
 * @param {Function} [opts.onStatus]   callback(text) hiển thị tiến trình
 * @returns {Promise<{tinhLaSo: (payload: object) => object}>}
 */
export async function createEngine({ loadPyodide, indexURL, bundle, onStatus = () => {} }) {
  onStatus("Đang nạp bộ chạy Python…");
  const py = await loadPyodide({
    indexURL,
    // Mọi tài nguyên Pyodide đều nằm trong gói app: không tải gì từ mạng.
    lockFileURL: `${indexURL}pyodide-lock.json`,
    stdin: () => null,
  });

  onStatus("Đang nạp engine an sao…");
  const root = "/app";
  py.FS.mkdirTree(root);
  for (const [path, content] of Object.entries(bundle)) {
    const full = `${root}/${path}`;
    const dir = full.slice(0, full.lastIndexOf("/"));
    py.FS.mkdirTree(dir);
    py.FS.writeFile(full, content);
  }
  py.runPython(`import sys\nif '${root}' not in sys.path:\n    sys.path.insert(0, '${root}')`);
  let bridge;
  try {
    bridge = py.pyimport("app_bridge");
  } catch (err) {
    throw new Error(`Không nạp được engine Python: ${err.message}`);
  }

  return {
    /** Lập lá số + vận hạn cho ngày xem. Ném Error nếu engine báo lỗi đầu vào. */
    tinhLaSo(payload) {
      let raw;
      try {
        raw = bridge.tinh_la_so(JSON.stringify(payload));
      } catch (err) {
        // Lỗi Python (traceback) — đưa thông báo gọn cho người dùng
        const msg = String(err?.message || err).split("\n").filter(Boolean).slice(-3).join(" ");
        throw new Error(`Engine báo lỗi: ${msg}`);
      }
      let data;
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error("Engine trả về dữ liệu không đọc được");
      }
      if (data.error) throw new Error(data.error);
      return data;
    },
  };
}
