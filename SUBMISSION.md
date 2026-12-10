# TAO Pulse — Hackathon Submission

**Hackathon:** 2026 Bittensor Global Hackathon
**Track:** Track 3 — Build with Bittensor Subnets
**Subnets integrated:** SN64 Chutes (LLM inference), SN50 Synth (price forecasts), SN22 Desearch (X search)

## Title
TAO Pulse

## One-liner
A daily plain-English market read for BTC, ETH and SOL, written by decentralized AI on three Bittensor subnets and checked against live prices.

## Description
TAO Pulse turns live market data into a "Daily Pulse" per coin: bias, support and resistance, sentiment and risk notes, plus a shareable PNG card.

Three Bittensor subnets work as one pipeline:
- **SN22 Desearch** pulls the top X posts about each coin from the last 24 hours.
- **SN50 Synth** gives a 24h probabilistic forecast (median and 90% band) from its best-scoring miners.
- **SN64 Chutes** runs an open-weight LLM that reads the prices, the forecast and the chatter and writes the analysis as strict JSON.

Every AI read is number-checked against live Binance prices. If a level is on the wrong side of price or the text quotes a price far from reality, TAO Pulse rejects it, shows a rule-based read instead and says why. Each card carries a transparency badge naming the subnet (and model) that answered, and a status panel shows each subnet's live state. The app degrades gracefully: with no keys it still works on live data and SN50's public leaderboard.

Stack: Next.js (App Router, TypeScript), next/og for cards, vitest tests, deployable to Vercel. Open source under MIT. New project built during the hackathon.

## Go-to-market pitch
- **Target users:** retail crypto traders and community leads, starting with fast-growing emerging-market communities (Nigeria and wider Africa) that already share daily market takes on X and Telegram.
- **Problem:** good analysis is either expensive (terminals, paid signals) or untrustworthy (hallucinating chatbots, shillers).
- **Why Bittensor:** SN64 inference costs fractions of a cent per read, SN50 provides a competitively scored forecast no single vendor sells, SN22 gives social context without the X API. Competition between miners keeps quality up and cost down.
- **Distribution:** every read is a shareable card with one-tap posting to X; community ambassadors post the Daily Pulse each morning; Telegram bot next.
- **Monetization:** free daily pulse; Pro at $5–9/month for more assets, hourly pulses (Synth 1h horizon), alerts and watchlists; B2B API and white-label cards for exchanges, communities and creators.
- **Roadmap:** Telegram bot and scheduled posts → more assets (XRP, HYPE, gold, oil, tokenized stocks via Synth) → liquidation-risk view → pay with TAO.

## 60-second demo video script

| Time | On screen | Voice-over |
| --- | --- | --- |
| 0:00–0:07 | TAO Pulse home page | "This is TAO Pulse: a daily crypto market read written by decentralized AI on Bittensor." |
| 0:07–0:17 | Subnet status panel | "It combines three subnets: Desearch on SN22 for live X chatter, Synth on SN50 for 24-hour forecasts from top miners, and Chutes on SN64 for the AI analyst." |
| 0:17–0:27 | Click "Generate Daily Pulse"; cards load | "One click pulls live prices for Bitcoin, Ethereum and Solana and sends everything to the subnets." |
| 0:27–0:38 | Zoom on BTC card: bias, summary, levels, badge | "Each coin gets a plain-English read: bias, support, resistance, sentiment and risk. The badge shows exactly which subnet and model answered." |
| 0:38–0:46 | Synth forecast range bar; open X chatter | "Here is Synth's forecast band, with today's price and the miners' median, and the X posts that shaped the sentiment." |
| 0:46–0:53 | Briefly show the code's number check / a fallback badge | "Every AI answer is checked against live prices. If it makes up a number, it's rejected and replaced with a safe rule-based read." |
| 0:53–1:00 | Click "Share card (PNG)", show card, then "Post on X" | "Share any read as a card in one tap. TAO Pulse: decentralized AI, honest numbers, every morning." |

## Links (fill in before submitting)
- GitHub repo: <add link>
- Live demo: <add Vercel link>
- Demo video: <add link>
