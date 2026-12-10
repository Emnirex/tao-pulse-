# TAO Pulse

**Your daily BTC, ETH and SOL market read, written by decentralized AI on Bittensor, for free.**

TAO Pulse pulls live market data and live Bittensor news events, asks a Bittensor LLM subnet to analyse them, and turns the answer into a plain-English "Daily Pulse" per coin: bias, key levels, sentiment and risk notes, plus a shareable PNG card. Every read shows which subnet produced it.

Built for the **2026 Bittensor Global Hackathon, Track 3: Build with Bittensor Subnets**.

> New project, started during the hackathon (December 2026). No pre-existing code.

![screenshot](docs/screenshot.png)

## Zero-cost setup

The default setup uses only **free** subnet access:

| Subnet | Role in TAO Pulse | Cost | Card needed? | Access |
| --- | --- | --- | --- | --- |
| **SN132 Kitani** | LLM analyst that writes the Daily Pulse | Free tier: 200 requests/day, 20/min | **No** (email verification only) | API key from https://kitani.ai |
| **SN45 AlphaRidge** | Verified news events (macro data releases, central banks, crypto mentions) | Free, public dashboard feed | **No** | No key: `https://api.alpharidge.ai/dashboard/items` |

Optional paid add-ons (kept in the code, off by default):

| Subnet | Role | Why optional |
| --- | --- | --- |
| SN64 Chutes | Alternative LLM | Pay-as-you-go; its free 200 requests/day perk was retired on 15 March 2026 |
| SN50 Synth | 24h probabilistic price forecast | Forecast endpoints need a paid plan (from $49/month); the public leaderboard is shown without a key |
| SN22 Desearch | Live X chatter | $5 starter credit requires attaching a card |

## Features

- **Live market data** for BTC, ETH, SOL: price, 24h change, 24h and 7d range, volume (Binance public market data, CoinGecko fallback) plus the Fear & Greed index.
- **Daily Pulse**: the LLM subnet (SN132 Kitani by default) writes a read per coin in strict JSON.
- **Verified news from SN45 AlphaRidge**: the public feed is scanned for events naming BTC, ETH or SOL and for macro events (economic data releases, central-bank decisions). They are shown on each coin card and passed to the LLM as context.
- **Number check**: every AI read is validated against live prices. Levels must sit on the right side of price and within 25% of it, and any dollar figure in the text must match live data (signed changes like "-$2,690" are compared with the live 24h move). Reads that fail fall back to a deterministic rule-based read, and the UI says why.
- **Provider fallback**: if Kitani hits its free-tier limit or errors, and a Chutes key is configured, TAO Pulse tries Chutes next; otherwise it uses the rule-based read.
- **Transparency badges**: each coin card says which subnet and model answered, e.g. "Answered by Bittensor SN132 · Kitani · qwen/qwen4-35b-a3b", and a status panel shows each subnet's state.
- **Shareable PNG cards** (1200x630) via `next/og` at `/api/card`, plus a one-tap "Post on X" intent.
- **Graceful degradation**: works with zero keys (rule-based reads + SN45 news), gets better with the free Kitani key.
- **Rate limiting** on all API routes, 5-minute response cache.

## Why these subnets

- **SN132 Kitani** routes OpenAI-compatible chat requests to independent GPU miners on Bittensor and verifies miner models before admitting them. Its free tier makes decentralized inference usable with no budget.
- **SN45 AlphaRidge** pays miners to find and verify real-world events from news, X and Telegram; validators check each claim against its source. That gives TAO Pulse a news layer that no single outlet controls, and it is public.

Pipeline: **SN45 news events + live prices → SN132 LLM analyst → number check → Daily Pulse + share card.**

## Setup

Requirements: Node.js 20+.

```bash
git clone <your-repo-url> tao-pulse
cd tao-pulse
npm install
cp .env.example .env.local
# Create a free Kitani account at https://kitani.ai, verify your email,
# create an API key, and paste it as KITANI_API_KEY in .env.local
npm run dev                  # http://localhost:3000
```

Tests and build:

```bash
npm test        # vitest
npm run build   # production build
```

## Environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `KITANI_API_KEY` | Recommended (free) | SN132 Kitani key. https://kitani.ai, no card |
| `KITANI_MODEL` | No | Default `qwen/qwen4-35b-a3b` (a free-tier model) |
| `ALPHARIDGE_ENABLED` | No | `on` by default; `off` skips the SN45 feed |
| `LLM_PROVIDER` | No | `auto` (Kitani then Chutes), `kitani`, `chutes` |
| `CHUTES_API_KEY` / `CHUTES_MODEL` | Optional paid | SN64 Chutes |
| `SYNTH_API_KEY` | Optional paid | SN50 Synth forecasts |
| `DESEARCH_API_KEY` | Optional paid | SN22 Desearch X search |
| `COINGECKO_DEMO_API_KEY` | No | Only if Binance market data fails |

Keys are read only on the server. Never commit `.env.local`.

## Deploy to Vercel

1. Push this repo to GitHub.
2. On https://vercel.com click **Add New → Project** and import the repo (framework: Next.js, defaults are fine).
3. In **Settings → Environment Variables** add `KITANI_API_KEY` (and any optional paid keys).
4. Click **Deploy**. Redeploy after changing env vars.

## API

- `GET /api/pulse`: full Daily Pulse (cached 5 min; `?fresh=1` to regenerate). 8 requests/min per IP.
- `GET /api/market`: live market snapshot only. 30 requests/min per IP.
- `GET /api/card?s=BTC&b=bullish&p=...`: 1200x630 PNG share card.

## Project structure

```
app/                  Next.js App Router pages and API routes
components/           Dashboard UI
lib/market.ts         Binance / CoinGecko / Fear & Greed
lib/subnets/llm.ts    Kitani SN132 + Chutes SN64 (OpenAI-compatible)
lib/subnets/alpharidge.ts  AlphaRidge SN45 public news feed
lib/subnets/synth.ts  Synth SN50 (optional paid)
lib/subnets/desearch.ts    Desearch SN22 (optional paid)
lib/pulse.ts          Prompt, JSON extraction, number check, fallback read
lib/runPulse.ts       Orchestrates the subnets
tests/                vitest unit tests (all network calls mocked)
```

## Go-to-market

**Who it's for.** Retail crypto traders and community leads who want a fast, honest daily read without paying for a terminal, starting with emerging-market crypto communities (Nigeria, Africa) where people already share daily market takes on X and Telegram.

**Why it wins.** Free decentralized inference (SN132) keeps per-read cost at zero for the free tier, SN45 adds verified news context, and the number check plus transparency badges make the output trustworthy.

**Acquisition.** Shareable PNG cards and "Post on X" turn every user into distribution; community ambassadors post the Daily Pulse each morning; a Telegram/X bot is next.

**Monetization.** Free daily pulse; Pro ($5–9/month) for more coins, hourly pulses, alerts and custom watchlists, and optional premium subnet data (SN50 forecasts, SN22 X chatter); a B2B API and white-label cards for exchanges, communities and creators.

**Roadmap.** Telegram bot and scheduled X posts → more assets → optional SN50 forecast and SN22 sentiment for Pro → pay-in-TAO subscriptions.

## Disclaimer

TAO Pulse is an educational tool. Nothing here is financial advice.

## License

MIT. See [LICENSE](LICENSE).
