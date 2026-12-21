# CF-Server-Monitor Theme — Vento Aureo (JoJo)

A *JoJo's Bizarre Adventure: Vento Aureo* baroque theme for [CF-Server-Monitor](https://github.com/huilang-me/CF-Server-Monitor).

## Highlights

- **Baroque Venetian Gold, Obsidian & JoJo Magenta** aesthetic (`Vento Aureo Dark`) + **6 Araki Color Shift palettes** (`Vento Aureo Dark`, `Vento Champagne` official light, `The World`, `Morioh`, `Stone Ocean`, `King Crimson`).
- **Live 6-Axis Stand Parameter Wheel** on both homepage cards and detail dossier, computed from real CPU headroom, best carrier latency, remaining monthly traffic quota, uptime, packet loss stability, and RAM headroom.
- **First-class Monthly Traffic & Reset Day Display**: shows `每月 X 日重置`, exact next reset date, countdown days, overage warnings (`OVERDRIVE`), unmetered `∞` cards, daily burn average, and projected cycle usage.
- **Junimo-style Dual-Strip Carrier Latency & Loss Blocks** + segmented gauges.
- **Menacing (`ゴゴゴ`) Active Status** & **`RETIRED` (再起不能)** offline seal.
- **Strict CFSM D1 Quota Compliance**: single `/api/config` & `/api/servers` fetch, throttled WebSocket `batchUpdate`, single-server detail subscription (`subscribe=<id>`), `visibilitychange` WS pause/resume, full public/private × Turnstile support, and `index.html` + `assets/` only output.

## Local Preview (with live monitor proxy)

```bash
npm install
VITE_DEV_PROXY=https://your-monitor.example.com npm run dev
```

## Deploy to CF-Server-Monitor

1. Push this repo to GitHub (`main` branch).
2. Enable **Settings → Actions → General → Workflow permissions → Read and write permissions** (`contents: write`).
3. GitHub Actions automatically builds `index.html` + `assets/` into the `dist` branch (preserving commit messages without force push).
4. In CF-Server-Monitor `/admin#/admin`, set the custom theme URL to:
   `https://github.com/<your-username>/<repo-name>/tree/dist`
5. If deploying as standalone GitHub Pages, select the `dist` branch in **Settings → Pages** and add `CORS_ALLOWED_ORIGINS` to your Cloudflare Worker environment variables.
