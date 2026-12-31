// UTXO Set Viewer — self-hosted server (zero dependencies, Node >= 18)
// Data sources, in order:
//   1. The user's own Bitcoin node via RPC (Umbrel Bitcoin app exports)
//   2. Public APIs (mempool.space) as fallback
//   3. Labeled snapshot constants for slow-moving aggregates
import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const PORT = process.env.PORT || 8080;
const RPC = {
  host: process.env.BITCOIN_RPC_HOST || "",
  port: process.env.BITCOIN_RPC_PORT || "8332",
  user: process.env.BITCOIN_RPC_USER || "",
  pass: process.env.BITCOIN_RPC_PASS || "",
};
const DONATIONS = {
  lightning: process.env.DONATION_LIGHTNING_ADDRESS || "",
  btc: process.env.DONATION_BTC_ADDRESS || "bc1qy2fw9yxnr3sva6lcvtssh9nhkqnq6m2h3c54kc",
};
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Snapshot aggregates (Dec 13, 2026, block ~979,907). Labeled as snapshots in
// the UI; a full UTXO-set scan is too heavy to run on every page load.
const SNAPSHOT = {
  asOf: "2026-12-13",
  block: 979907,
  totalUtxos: 161336837,
  totalBtc: 20124482,
  satoshi: { btc: 1095902, rewardsUntouched: 21918, rewardsTotal: 21953 },
  quantumExposedBtc: 6171805,
  dust: { outputs: 1771101, btc: 1.2 },
  biggestUtxoBtc: 130010,
  scriptTypes: [
    ["Taproot (P2TR)", 51886224, 172326],
    ["Native SegWit (P2WPKH)", 49693582, 9138461],
    ["Legacy (P2PKH)", 42897957, 4264326],
    ["Nested/multisig (P2SH)", 11266825, 2932076],
    ["SegWit multisig (P2WSH)", 2860489, 1920388],
    ["Bare multisig", 2568548, 67],
    ["Early coins (P2PK)", 44598, 1694219],
    ["Other", 118614, 2618],
  ],
};

async function rpc(method, params = [], timeoutMs = 8000) {
  if (!RPC.host) throw new Error("no node configured");
  const res = await fetch(`http://${RPC.host}:${RPC.port}/`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Basic " + Buffer.from(`${RPC.user}:${RPC.pass}`).toString("base64"),
    },
    body: JSON.stringify({ jsonrpc: "1.0", id: "utxo-viewer", method, params }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message || "rpc error");
  return json.result;
}

async function getJson(url, timeoutMs = 8000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return res.json();
}

let cache = { at: 0, data: null };
async function state() {
  if (cache.data && Date.now() - cache.at < 30000) return cache.data;
  const out = { snapshot: SNAPSHOT, donations: DONATIONS, source: "public APIs", tip: null, priceUsd: null, node: null, latestBlock: null };
  // 1) Own node first
  try {
    const info = await rpc("getblockchaininfo");
    out.source = "your Bitcoin node";
    out.tip = info.blocks;
    out.node = { chain: info.chain, blocks: info.blocks, headers: info.headers, synced: !info.initialblockdownload, sizeOnDiskGb: +(info.size_on_disk / 1e9).toFixed(1) };
    try {
      const hash = await rpc("getblockhash", [info.blocks]);
      const block = await rpc("getblock", [hash, 1]);
      out.latestBlock = { height: block.height, txCount: block.nTx, time: block.time, hash: block.hash };
    } catch { /* non-fatal */ }
  } catch { /* fall through to public APIs */ }
  // 2) Public fallback / price
  if (out.tip == null) {
    try {
      const r = await fetch("https://mempool.space/api/blocks/tip/height", { signal: AbortSignal.timeout(8000) });
      out.tip = parseInt(await r.text(), 10);
    } catch { /* leave null */ }
  }
  try {
    const prices = await getJson("https://mempool.space/api/v1/prices");
    out.priceUsd = prices.USD;
  } catch { /* leave null */ }
  cache = { at: Date.now(), data: out };
  return out;
}

async function addressUtxos(address) {
  if (!/^[a-zA-Z0-9]{14,90}$/.test(address)) throw new Error("invalid address");
  const utxos = await getJson(`https://mempool.space/api/address/${address}/utxo`, 12000);
  return {
    address,
    count: utxos.length,
    totalBtc: utxos.reduce((s, u) => s + u.value, 0) / 1e8,
    chunks: utxos.sort((a, b) => b.value - a.value).slice(0, 100)
      .map((u) => ({ btc: u.value / 1e8, confirmed: u.status.confirmed, height: u.status.block_height || null })),
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const json = (code, obj) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };
  try {
    if (url.pathname === "/api/state") return json(200, await state());
    if (url.pathname === "/api/address") return json(200, await addressUtxos(url.searchParams.get("a") || ""));
    if (url.pathname === "/health") return json(200, { ok: true });
    const html = await readFile(path.join(__dirname, "public", "index.html"));
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(html);
  } catch (e) {
    json(502, { error: String(e.message || e) });
  }
});
server.listen(PORT, () => console.log(`UTXO Set Viewer on :${PORT} (node RPC: ${RPC.host ? RPC.host + ":" + RPC.port : "not configured, public APIs"})`));
