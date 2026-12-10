import type { Coin, FetchLike, NewsEvent } from "../types";

/**
 * Bittensor SN45 — AlphaRidge. Real-time market-intelligence events mined from news, X and Telegram
 * and checked by validators. The public dashboard feed needs no key:
 * GET https://api.alpharidge.ai/dashboard/items?category=finance&limit=200
 */
export const ALPHARIDGE_ITEMS = "https://api.alpharidge.ai/dashboard/items";

export interface CoinNews {
  coin: NewsEvent[];
  macro: NewsEvent[];
  scanned: number;
  newestAt: string | null;
}

const COIN_TERMS: Record<Coin, RegExp> = {
  BTC: /\b(bitcoin|btc)\b/i,
  ETH: /\b(ethereum|ether|eth)\b/i,
  SOL: /\b(solana)\b/i,
};
const CRYPTO_TERMS = /\b(crypto|cryptocurrency|stablecoin|coinbase|binance|blockchain|digital asset)\b/i;
/** Macro event types that move risk assets such as BTC. */
const MACRO_TYPES = new Set(["economic_data", "monetary_policy"]);
const CENTRAL_BANK = /\b(federal reserve|central bank|reserve bank|bureau of labor statistics|bureau of labour statistics|bureau of economic analysis)\b/i;

export function parseAlphaRidgeItems(j: any): NewsEvent[] {
  const list: any[] = Array.isArray(j?.items) ? j.items : Array.isArray(j) ? j : [];
  const seen = new Set<string>();
  const out: NewsEvent[] = [];
  for (const i of list) {
    const headline = String(i?.headline ?? "").replace(/\s+/g, " ").trim();
    const key = headline.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\blabour\b/g, "labor").trim();
    if (!headline || i?.status === "rejected" || seen.has(key)) continue;
    seen.add(key);
    out.push({
      headline,
      category: String(i?.category ?? ""),
      eventType: String(i?.event_type ?? ""),
      verification: i?.verification ? String(i.verification) : null,
      receivedAt: String(i?.received_at ?? ""),
    });
  }
  return out;
}

export function splitCoinNews(all: NewsEvent[], coin: Coin, maxCoin = 4, maxMacro = 6): CoinNews {
  const coinNews = all.filter((e) => COIN_TERMS[coin].test(e.headline) || (CRYPTO_TERMS.test(e.headline) && !Object.values(COIN_TERMS).some((re) => re.test(e.headline)))).slice(0, maxCoin);
  const macroAll = all.filter((e) => e.category === "finance" && (MACRO_TYPES.has(e.eventType) || CENTRAL_BANK.test(e.headline)) && !coinNews.includes(e));
  // Prefer central-bank and major statistics-office releases over generic "data release" items.
  const weight = (e: NewsEvent) => (CENTRAL_BANK.test(e.headline) ? 3 : 0) + (e.eventType === "monetary_policy" ? 3 : 0) + (/\((US|GB|EU|CN)\)/.test(e.headline) ? 2 : 0) + (e.verification === "confirmed" ? 1 : 0);
  const macro = macroAll.map((e, i) => ({ e, i, w: weight(e) })).sort((x, y) => y.w - x.w || x.i - y.i).slice(0, maxMacro).map((x) => x.e);
  const newestAt = all.map((e) => e.receivedAt).filter(Boolean).sort().pop() ?? null;
  return { coin: coinNews, macro, scanned: all.length, newestAt };
}

/** Public SN45 feed: the latest general items (for coin mentions) plus finance items (for macro), 2 pages each. */
export async function fetchAlphaRidgeEvents(f: FetchLike = fetch): Promise<NewsEvent[]> {
  const out: any[] = [];
  for (const category of ["", "finance"]) {
    let cursor: string | null = null;
    for (let page = 0; page < 2; page++) {
      const url = ALPHARIDGE_ITEMS + "?limit=200" + (category ? "&category=" + category : "") + (cursor ? "&cursor=" + encodeURIComponent(cursor) : "");
      const res = await f(url, { cache: "no-store" });
      if (!res.ok) throw new Error("AlphaRidge HTTP " + res.status);
      const j = await res.json();
      if (Array.isArray(j?.items)) out.push(...j.items);
      cursor = j?.next_cursor ? String(j.next_cursor) : null;
      if (!cursor) break;
    }
  }
  return parseAlphaRidgeItems({ items: out });
}
