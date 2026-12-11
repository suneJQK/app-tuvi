// Dev server cho preview: mỗi lần có thay đổi trong web/, engine/, scripts/ thì
// tự build lại www/ rồi phục vụ bản mới. Không cache để trình duyệt luôn nhận bản mới.
// Chạy: npm run dev   (PORT=xxxx để đổi cổng, mặc định 8098)
import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { watch } from "node:fs";
import { execFileSync } from "node:child_process";
import { extname, join, normalize } from "node:path";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const www = join(root, "www");
const port = Number(process.env.PORT || 8098);
const host = process.env.HOST || "0.0.0.0";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
  ".zip": "application/zip",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".pdf": "application/pdf",
};

function build() {
  const started = Date.now();
  try {
    const out = execFileSync("node", [join(root, "scripts", "build-www.mjs")], {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
    }).toString().trim();
    console.log(`[dev] build ${Date.now() - started}ms · ${out.split("\n").pop()}`);
  } catch (err) {
    console.error("[dev] build lỗi:", (err.stderr || err.message || "").toString().slice(0, 2000));
  }
}

build();

// Theo dõi thay đổi nguồn -> build lại (gộp nhiều sự kiện trong 250ms)
let timer = null;
const schedule = (why) => {
  clearTimeout(timer);
  timer = setTimeout(() => { console.log(`[dev] thay đổi: ${why}`); build(); }, 250);
};
for (const dir of ["web", "engine", "scripts"]) {
  const target = join(root, dir);
  if (!existsSync(target)) continue;
  watch(target, { recursive: true }, (_event, file) => {
    if (!file || /__pycache__|\.pyc$/.test(file)) return;
    schedule(`${dir}/${file}`);
  });
}

createServer((req, res) => {
  try {
    const url = decodeURIComponent((req.url || "/").split("?")[0]);
    let file = normalize(join(www, url));
    if (!file.startsWith(www)) { res.writeHead(403).end("Forbidden"); return; }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!existsSync(file)) {
      // SPA: đường dẫn không tồn tại thì trả index.html (trừ tài nguyên có đuôi file)
      if (extname(url)) { res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Không tìm thấy"); return; }
      file = join(www, "index.html");
    }
    res.writeHead(200, {
      "content-type": MIME[extname(file).toLowerCase()] || "application/octet-stream",
      "cache-control": "no-store, no-cache, must-revalidate, max-age=0",
      "pragma": "no-cache",
      "access-control-allow-origin": "*",
    });
    createReadStream(file).pipe(res);
  } catch (err) {
    res.writeHead(500, { "content-type": "text/plain; charset=utf-8" }).end(`Lỗi server: ${err.message}`);
  }
}).listen(port, host, () => console.log(`[dev] http://${host}:${port} · tự build lại khi có thay đổi`));
