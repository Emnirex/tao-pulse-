# TAO Pulse

**Your daily BTC, ETH and SOL market read, written by decentralized AI on Bittensor.**

TAO Pulse pulls live market data, asks Bittensor subnets to analyse it, and turns the answer into a plain-English "Daily Pulse" per coin: bias, key levels, sentiment and risk notes, plus a shareable PNG card. Every read shows which subnet produced it.

Built for the **2026 Bittensor Global Hackathon — Track 3: Build with Bittensor Subnets**.

> New project, started during the hackathon (December 2026). No pre-existing code.

![screenshot](docs/screenshot.png)

## Features

- **Live market data** for BTC, ETH, SOL: price, 24h change, 24h and 7d range, volume (Binance public market data, CoinGecko fallback) plus the Fear & Greed index.
- **Daily Pulse**: Bittensor **SN64 (Chutes)** writes a read per coin in strict JSON.
- **Number check**: every AI read is validated against live prices (levels must sit on the right side of price and within 25% of it, and any dollar figure in the text must be close to live data). Reads that fail fall back to a deterministic rule-based read, and the UI says why.
- **24h forecast**: Bittensor **SN50 (Synth)** probabilistic forecast (median and 90% band) from the subnet's top-ranked miners, shown next to the read and fed to the LLM.
- **X chatter**: Bittensor **SN22 (Desearch)** live X search per coin, fed to the LLM as sentiment context and shown in the card.
- **Transparency badges**: each coin card says "Answered by Bittensor SN64 · Chutes · <model>" or "Rule-based fallback", and a subnet status panel shows live / key needed / error for each subnet.
- **Shareable PNG cards** (1200x630) via `next/og` at `/api/card`, plus a one-tap "Post on X" intent.
- **Graceful degradation**: works with zero keys (rule-based reads + live SN50 public leaderboard), gets better with each key.
- **Rate limiting** on all API routes, 5-minute response cache.

## Which subnets and why

| Subnet | What TAO Pulse uses it for | Why Bittensor |
| --- | --- | --- |
| **SN64 Chutes** (`https://llm.chutes.ai/v1`, OpenAI-compatible) | Writes the Daily Pulse from the numbers | Open-weight models served by competing GPU miners, often far cheaper per token than centralized APIs, with TEE options |
| **SN50 Synth** (`https://api.synthdata.co`) | 24h price distribution (median, 5th and 95th percentile) | Forecasts are an ensemble of the best miners on a live, continuously scored leaderboard; you cannot buy that from a single quant shop |
| **SN22 Desearch** (`https://api.desearch.ai`) | Top X posts per coin from the last 24h | Decentralized search index, so social context does not depend on the X API |

The three subnets form one pipeline: **SN22 (what people say) + SN50 (what miners forecast) → SN64 (an analyst that explains it)**, and the output is checked against live market data before it is shown.

## Setup

Requirements: Node.js 20+.

```bash
git clone <your-repo-url> tao-pulse
cd tao-pulse
npm install
cp .env.example .env.local   # then fill in the keys you have
npm run dev                  # http://localhost:3000
```

Tests and build:

```bash
npm test        # vitest
npm run build   # production build
```

## Environment variables

| Variable | Required | Where to get it |
| --- | --- | --- |
| `CHUTES_API_KEY` | Recommended | https://chutes.ai → sign in → API keys (starts with `cpk_`). Pay-as-you-go, no free tier; a few dollars covers thousands of pulses |
| `CHUTES_MODEL` | No | Any id from https://llm.chutes.ai/v1/models (default `google/gemma-4-26B-A4B-it-TEE`) |
| `SYNTH_API_KEY` | Optional | https://dashboard.synthdata.co (paid plan). Without it the app shows SN50's public leaderboard only |
| `DESEARCH_API_KEY` | Optional | https://console.desearch.ai → API Keys ($5 starter credit after adding a card) |
| `COINGECKO_DEMO_API_KEY` | No | Only used if Binance market data fails |

Keys are read only on the server. Never commit `.env.local`.

## Deploy to Vercel

1. Push this repo to GitHub.
2. On https://vercel.com click **Add New → Project** and import the repo (framework: Next.js, defaults are fine).
3. In **Settings → Environment Variables** add `CHUTES_API_KEY` (and `SYNTH_API_KEY`, `DESEARCH_API_KEY` if you have them).
4. Click **Deploy**. Redeploy after changing env vars.

## API

- `GET /api/pulse` — full Daily Pulse (cached 5 min; `?fresh=1` to regenerate). 8 requests/min per IP.
- `GET /api/market` — live market snapshot only. 30 requests/min per IP.
- `GET /api/card?s=BTC&b=bullish&p=...` — 1200x630 PNG share card.

## Project structure

```
app/                 Next.js App Router pages and API routes
components/          Dashboard UI
lib/market.ts        Binance / CoinGecko / Fear & Greed
lib/subnets/         chutes.ts (SN64), synth.ts (SN50), desearch.ts (SN22)
lib/pulse.ts         Prompt, JSON extraction, number check, fallback read
lib/runPulse.ts      Orchestrates the subnets
tests/               vitest unit tests (all network calls mocked)
```

## Go-to-market

**Who it's for.** Retail crypto traders and community leads who want a fast, honest daily read without paying for a terminal, starting with emerging-market crypto communities (Nigeria, Africa) where people already share daily market takes on X and Telegram.

**Why it wins.** Decentralized inference (SN64) keeps per-read cost at fractions of a cent, SN50 adds a forecast no single provider sells, and the number check plus transparency badges make the output trustworthy.

**Acquisition.** Shareable PNG cards and "Post on X" turn every user into distribution; community ambassadors post the Daily Pulse each morning; a Telegram/X bot is next.

**Monetization.** Free daily pulse; Pro ($5–9/month) for more coins, hourly pulses using SN50's 1h horizon, alerts and custom watchlists; a B2B API and white-label cards for exchanges, communities and creators.

**Roadmap.** Telegram bot and scheduled X posts → more assets (Synth covers XRP, HYPE, gold, oil, tokenized equities) → liquidation-risk view from Synth → pay-in-TAO subscriptions.

## Disclaimer

TAO Pulse is an educational tool. Nothing here is financial advice.

## License

MIT — see [LICENSE](LICENSE).
