// The Satoshi Standoff (Bitcoin-only edition) — zero-dependency static server
import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
const PORT = process.env.PORT || 8080;
const LIGHTNING = process.env.DONATION_LIGHTNING_ADDRESS || "";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/health") { res.writeHead(200, {"content-type":"application/json"}); return res.end(JSON.stringify({ok:true})); }
  try {
    let html = await readFile(path.join(__dirname, "public", "index.html"), "utf8");
    html = html.split("__DONATION_LIGHTNING__").join(LIGHTNING);
    res.writeHead(200, {"content-type":"text/html; charset=utf-8"}); res.end(html);
  } catch (e) { res.writeHead(502, {"content-type":"application/json"}); res.end(JSON.stringify({error:String(e.message||e)})); }
});
server.listen(PORT, () => console.log(`Satoshi Standoff on :${PORT}`));
