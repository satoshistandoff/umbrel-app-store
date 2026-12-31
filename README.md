# UTXO Set Viewer — Umbrel Community App Store package

Explore Bitcoin's UTXO set (~161 million unspent coin chunks) from your own
Umbrel: Live totals, Satoshi's untouched coins, lock (address/signature)
types from P2PK to Taproot, quantum-exposed coins, lost/dust/biggest coins,
address search, and history. Free, with an on-chain Bitcoin
donation footer (like Public Pool's).

## What's in here

```
umbrel-app-store.yml                  Community store identity (id: satoshi-standoff)
satoshi-standoff-utxo-viewer/         The Umbrel app package
  umbrel-app.yml                      Store listing manifest
  docker-compose.yml                  app_proxy + web service, Bitcoin dependency env
  exports.sh                          (no exports needed yet)
  icon.svg                            App icon (first draft)
  gallery/                            Screenshot placeholders — replace before publishing
app/                                  The app itself (zero-dependency Node server)
  server.js                           RPC-to-own-node first, public-API fallback
  public/index.html                   Nine-tab UI + donation footer (QR + copy buttons)
  Dockerfile                          node:22-alpine, non-root
docker-compose.dev.yml                Run/test locally without Umbrel
.github/workflows/build.yml           Builds multi-arch (amd64+arm64) image to GHCR
```

**Data sources:** the server asks the user's own Bitcoin node first
(`getblockchaininfo` via the Umbrel Bitcoin app's exported RPC credentials)
for chain tip/latest block, falls back to mempool.space public APIs, and
uses clearly-labeled snapshot constants (Dec 13, 2026) for heavy whole-set
aggregates (script-type table, Satoshi/quantum/dust totals) — a full
UTXO-set scan is too heavy to run per page load. Address search uses the
mempool.space UTXO API. QR codes in the donation footer are rendered by
api.qrserver.com; swap in a local QR generator later if you want zero
third-party calls.

## Donation address

On-chain only. The address is already set
in `satoshi-standoff-utxo-viewer/docker-compose.yml` (and
`docker-compose.dev.yml` for local testing):
`bc1qy2fw9yxnr3sva6lcvtssh9nhkqnq6m2h3c54kc`. Note: a static donation
address is public forever and links every donation together. The Lightning
card stays hidden while `DONATION_LIGHTNING_ADDRESS` is empty.

## Publishing the community app store (GitHub steps)

Nothing here is published yet. When you're ready:

1. Create a public GitHub repo (suggested name: `umbrel-app-store`) under
   your account. Optionally start from Umbrel's template:
   https://github.com/getumbrel/umbrel-community-app-store ("Use this template").
2. Push this whole folder to that repo.
3. Replace every `REPLACE_GITHUB_USERNAME` in
   `satoshi-standoff-utxo-viewer/umbrel-app.yml` and `docker-compose.yml`
   with your GitHub username.
4. Add real gallery screenshots
   (`gallery/1.png`, `2.png`, `3.png` — see `gallery/README.txt`).
5. The included GitHub Action builds and pushes the Docker image to GHCR
   (`ghcr.io/<you>/utxo-viewer`) for both amd64 and arm64. After the first
   run, make the GHCR package **public** (repo → Packages → utxo-viewer →
   Package settings → Change visibility), then pin the image in
   `docker-compose.yml` by digest: `image: ghcr.io/<you>/utxo-viewer:0.1.0@sha256:<digest>`.
6. On any Umbrel: App Store → ⋯ → Community App Stores → add your repo URL.
   The app appears and installs like an official one. Share that URL on
   TikTok/X/Nostr — that's your distribution.

## Test it locally first

```bash
docker compose -f docker-compose.dev.yml up --build   # http://localhost:3021
# or without Docker:
cd app && node server.js                              # http://localhost:8080
```

## What remains

- [x] On-chain donation address set (bc1qy2fw9yxnr3sva6lcvtssh9nhkqnq6m2h3c54kc); on-chain only, no Lightning
- [ ] GitHub username replacement + repo creation + first GHCR image push
- [ ] Real gallery screenshots; icon is a first draft, refine if desired
- [ ] Test install on real umbrelOS hardware (app_proxy, Bitcoin dependency,
      RPC env vars) — not yet done
- [ ] Optional: local QR generation instead of api.qrserver.com
- [ ] Optional: periodic snapshot refresh job for the aggregate stats
- [ ] Later: official Umbrel App Store submission (they currently favor
      established apps; community store first, popularity second, then apply)
- [ ] Later: Start9/StartOS package (`.s9pk`) reusing the same Docker image
