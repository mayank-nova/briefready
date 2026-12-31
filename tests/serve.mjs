/* Runs the site and the backend on one local address, the way vercel.json does online.
   First, in backend/: npm run dev   Then: node tests/serve.mjs   and open http://127.0.0.1:4190 */
import { createServer, request } from "node:http"; import { readFile } from "node:fs/promises"; import { extname, join, normalize, sep } from "node:path"; import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../site/", import.meta.url)), { headers, redirects } = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8")), [port = 4190, api = 3000] = process.argv.slice(2);
const TYPE = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".txt": "text/plain", ".xml": "application/xml", ".webmanifest": "application/manifest+json" };
createServer(async (q, r) => {
  let path; try { path = decodeURIComponent(q.url.split("?")[0]); } catch { r.statusCode = 400; return r.end(); }
  if (path.startsWith("/api/")) { const up = request({ host: "127.0.0.1", port: api, path: q.url, method: q.method, headers: q.headers }, (a) => { r.writeHead(a.statusCode, a.headers); a.pipe(r); }); up.on("error", () => { r.statusCode = 503; r.end('{"error":"Start the backend first: npm run dev in backend/"}'); }); return q.pipe(up); }
  headers[0].headers.forEach((h) => r.setHeader(h.key, h.value)); r.setHeader("Cache-Control", "no-store");
  const go = redirects.find((x) => x.source === path); if (go) { r.writeHead(308, { location: go.destination }); return r.end(); }
  const file = normalize(join(root, path.endsWith("/") ? path + "index.html" : path)), hidden = /[\\/]\./.test(file.slice(root.length - 1));
  try { if (!file.startsWith(root.replace(/[\\/]$/, "") + sep) || hidden) throw 0; const body = await readFile(file); r.setHeader("content-type", TYPE[extname(file)] || "application/octet-stream"); r.end(body); }
  catch { r.writeHead(404, { "content-type": TYPE[".html"] }); r.end(await readFile(join(root, "404.html"))); }
}).listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}`));
