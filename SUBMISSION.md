# TAO Pulse: Hackathon Submission

**Hackathon:** 2026 Bittensor Global Hackathon
**Track:** Track 3, Build with Bittensor Subnets
**Subnets integrated (free):** SN132 Kitani (LLM inference, free tier, no card), SN45 AlphaRidge (verified news events, public no-key feed)
**Optional paid add-ons:** SN64 Chutes (LLM), SN50 Synth (24h forecasts), SN22 Desearch (X search)

## Title
TAO Pulse

## One-liner
A daily plain-English market read for BTC, ETH and SOL, written by a free Bittensor LLM subnet (SN132 Kitani) using verified news events from Bittensor SN45 AlphaRidge, and checked against live prices.

## Description
TAO Pulse turns live market data into a "Daily Pulse" per coin: bias, support and resistance, sentiment and risk notes, plus a shareable PNG card.

Two free Bittensor subnets work as one pipeline:
- **SN45 AlphaRidge** supplies verified real-world news events from its public dashboard feed (no key): macro data releases, central-bank decisions and any events naming BTC, ETH or SOL.
- **SN132 Kitani** runs an open-weight LLM on Bittensor miners (free tier: 200 requests/day, no card) that reads the prices, the SN45 events and the Fear & Greed index and writes the analysis as strict JSON.

Every AI read is number-checked against live Binance prices. If a level is on the wrong side of price or the text quotes a price far from reality, TAO Pulse rejects it, shows a rule-based read instead and says why. Each card carries a transparency badge naming the subnet and model that answered, and a status panel shows each subnet's live state. Paid subnets (Chutes SN64, Synth SN50, Desearch SN22) remain as optional add-ons.

Stack: Next.js (App Router, TypeScript), next/og for cards, vitest tests, deployable to Vercel. Open source under MIT. New project built during the hackathon.

## Go-to-market pitch
- **Target users:** retail crypto traders and community leads, starting with fast-growing emerging-market communities (Nigeria and wider Africa) that already share daily market takes on X and Telegram.
- **Problem:** good analysis is either expensive (terminals, paid signals) or untrustworthy (hallucinating chatbots, shillers).
- **Why Bittensor:** SN132's free tier makes decentralized inference free for users, and competition between miners keeps quality up. SN45's incentive for verified events gives a news layer checked by validators rather than one outlet.
- **Distribution:** every read is a shareable card with one-tap posting to X; community ambassadors post the Daily Pulse each morning; Telegram bot next.
- **Monetization:** free daily pulse; Pro at $5–9/month for more assets, hourly pulses, alerts and watchlists, with optional premium subnet data (SN50 forecasts, SN22 X chatter); B2B API and white-label cards for exchanges, communities and creators.
- **Roadmap:** Telegram bot and scheduled posts → more assets → Pro tier with SN50/SN22 → pay with TAO.

## 60-second demo video script

| Time | On screen | Voice-over |
| --- | --- | --- |
| 0:00–0:07 | TAO Pulse home page | "This is TAO Pulse: a daily crypto market read written by decentralized AI on Bittensor, running entirely on free subnet access." |
| 0:07–0:17 | Subnet status panel | "It uses two free subnets: Kitani on SN132, a free LLM tier with no card, and AlphaRidge on SN45, whose public feed lists verified news events." |
| 0:17–0:27 | Click "Generate Daily Pulse"; cards load | "One click pulls live prices for Bitcoin, Ethereum and Solana, scans the latest SN45 events, and sends everything to the SN132 model." |
| 0:27–0:38 | Zoom on BTC card: bias, summary, levels, badge | "Each coin gets a plain-English read: bias, support, resistance, sentiment and risk. The badge shows exactly which subnet and model answered." |
| 0:38–0:46 | SN45 news list on the card | "Here are today's verified macro events from AlphaRidge, like economic data releases and central-bank decisions, that shaped the read." |
| 0:46–0:53 | Show the number-check / fallback badge briefly | "Every AI answer is checked against live prices. If it makes up a number, it's rejected and replaced with a safe rule-based read." |
| 0:53–1:00 | Click "Share card (PNG)", show card, then "Post on X" | "Share any read as a card in one tap. TAO Pulse: decentralized AI, honest numbers, every morning, for free." |

## Links (fill in before submitting)
- GitHub repo: <add link>
- Live demo: <add Vercel link>
- Demo video: <add link>
