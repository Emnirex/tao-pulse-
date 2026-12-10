import { COINS, type Coin, type FearGreed, type FetchLike, type MarketSnapshot } from "./types";

const BINANCE = "https://data-api.binance.vision/api/v3";
const COINGECKO = "https://api.coingecko.com/api/v3";
const GECKO_IDS: Record<Coin, string> = { BTC: "bitcoin", ETH: "ethereum", SOL: "solana" };

function num(v: unknown): number {
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : NaN;
}

export function parseBinance(symbol: Coin, ticker: Record<string, unknown>, klines: unknown[][]): MarketSnapshot {
  const highs = klines.map((k) => num(k[2])).filter(Number.isFinite);
  const lows = klines.map((k) => num(k[3])).filter(Number.isFinite);
  const snap: MarketSnapshot = {
    symbol,
    price: num(ticker.lastPrice),
    change24hPct: num(ticker.priceChangePercent),
    high24h: num(ticker.highPrice),
    low24h: num(ticker.lowPrice),
    high7d: highs.length ? Math.max(...highs) : num(ticker.highPrice),
    low7d: lows.length ? Math.min(...lows) : num(ticker.lowPrice),
    volume24hUsd: num(ticker.quoteVolume),
    source: "binance",
  };
  if (!Number.isFinite(snap.price) || snap.price <= 0) throw new Error("Binance returned no price for " + symbol);
  return snap;
}

async function fetchBinance(symbol: Coin, f: FetchLike): Promise<MarketSnapshot> {
  const pair = symbol + "USDT";
  const [t, k] = await Promise.all([
    f(BINANCE + "/ticker/24hr?symbol=" + pair, { cache: "no-store" }),
    f(BINANCE + "/klines?symbol=" + pair + "&interval=1d&limit=7", { cache: "no-store" }),
  ]);
  if (!t.ok || !k.ok) throw new Error("Binance HTTP " + t.status + "/" + k.status);
  return parseBinance(symbol, await t.json(), await k.json());
}

export function parseCoinGecko(rows: Record<string, any>[]): MarketSnapshot[] {
  return COINS.map((symbol) => {
    const r = rows.find((x) => x.id === GECKO_IDS[symbol]);
    if (!r) throw new Error("CoinGecko missing " + symbol);
    const spark: number[] = r.sparkline_in_7d?.price ?? [];
    return {
      symbol,
      price: num(r.current_price),
      change24hPct: num(r.price_change_percentage_24h),
      high24h: num(r.high_24h),
      low24h: num(r.low_24h),
      high7d: spark.length ? Math.max(...spark) : num(r.high_24h),
      low7d: spark.length ? Math.min(...spark) : num(r.low_24h),
      volume24hUsd: num(r.total_volume),
      source: "coingecko" as const,
    };
  });
}

async function fetchCoinGecko(f: FetchLike, demoKey?: string): Promise<MarketSnapshot[]> {
  const url = COINGECKO + "/coins/markets?vs_currency=usd&sparkline=true&ids=" + COINS.map((c) => GECKO_IDS[c]).join(",");
  const res = await f(url, { cache: "no-store", headers: demoKey ? { "x-cg-demo-api-key": demoKey } : {} });
  if (!res.ok) throw new Error("CoinGecko HTTP " + res.status);
  return parseCoinGecko(await res.json());
}

/** Live BTC/ETH/SOL data: Binance public market data first, CoinGecko as fallback. */
export async function fetchMarkets(f: FetchLike = fetch, demoKey?: string): Promise<MarketSnapshot[]> {
  try {
    return await Promise.all(COINS.map((c) => fetchBinance(c, f)));
  } catch (err) {
    console.warn("Binance failed, trying CoinGecko:", (err as Error).message);
    return fetchCoinGecko(f, demoKey);
  }
}

export async function fetchFearGreed(f: FetchLike = fetch): Promise<FearGreed | null> {
  try {
    const res = await f("https://api.alternative.me/fng/?limit=1", { cache: "no-store" });
    if (!res.ok) return null;
    const j = await res.json();
    const d = j?.data?.[0];
    const value = num(d?.value);
    return Number.isFinite(value) ? { value, label: String(d.value_classification ?? "") } : null;
  } catch {
    return null;
  }
}
