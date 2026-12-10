import { describe, expect, it } from "vitest";
import { runPulse, pickProviders } from "../lib/runPulse";
import { createRateLimiter } from "../lib/ratelimit";
import { parseAlphaRidgeItems, splitCoinNews } from "../lib/subnets/alpharidge";
import { validateRead } from "../lib/pulse";
import { jsonRes, btc } from "./fixtures";
import type { FetchLike } from "../lib/types";

const PRICES: Record<string, number> = { BTCUSDT: 50000, ETHUSDT: 3000, SOLUSDT: 150 };

const AR_ITEMS = {
  items: [
    { headline: "Bitcoin ETF sees record inflows", category: "finance", event_type: "fund_flow", verification: "confirmed", status: "novelty", received_at: "2026-12-10T10:00:00Z" },
    { headline: "US Department of Labor: CPI data release", category: "finance", event_type: "economic_data", verification: "reported", status: "novelty", received_at: "2026-12-10T11:00:00Z" },
    { headline: "Liverpool U19s and Porto: result", category: "sports", event_type: "match_result", status: "novelty", received_at: "2026-12-10T11:05:00Z" },
    { headline: "Solana upgrade shipped", category: "technology", event_type: "product_launch", status: "rejected", received_at: "2026-12-10T11:06:00Z" },
    { headline: null, category: "finance", status: "queued", received_at: "2026-12-10T11:07:00Z" },
  ],
  next_cursor: null,
};

function mockFetch(opts: { kitaniAnswer?: string; kitaniStatus?: number; chutesAnswer?: string } = {}): { f: FetchLike; calls: string[] } {
  const calls: string[] = [];
  const f: FetchLike = async (url, init) => {
    calls.push(url);
    const pair = /symbol=([A-Z]+)/.exec(url)?.[1] ?? "";
    if (url.includes("/ticker/24hr")) {
      const p = PRICES[pair];
      return jsonRes({ lastPrice: String(p), priceChangePercent: "2.5", highPrice: String(p * 1.02), lowPrice: String(p * 0.97), quoteVolume: "1000000" });
    }
    if (url.includes("/klines")) { const p = PRICES[pair]; return jsonRes([[0, "0", String(p * 1.05), String(p * 0.9)]]); }
    if (url.includes("alternative.me")) return jsonRes({ data: [{ value: "20", value_classification: "Extreme Fear" }] });
    if (url.includes("leaderboard")) return jsonRes([{ neuron_uid: 3, rewards: 0.5 }]);
    if (url.includes("alpharidge")) return jsonRes(AR_ITEMS);
    if (url.includes("prediction-percentiles")) {
      const sym = /asset=([A-Z]+)/.exec(url)![1];
      const p = PRICES[sym + "USDT"];
      expect((init?.headers as Record<string, string>).Authorization).toBe("Apikey test-synth");
      return jsonRes({ current_price: p, forecast_future: { percentiles: [{ "0.05": p * 0.95, "0.5": p * 1.01, "0.95": p * 1.06 }] } });
    }
    if (url.includes("desearch")) return jsonRes([{ text: "bullish vibes", user: { username: "trader" } }]);
    if (url.includes("kitani")) {
      if (opts.kitaniStatus) return jsonRes({ error: { message: "Free tier limit reached." } }, opts.kitaniStatus);
      return jsonRes({ choices: [{ message: { content: opts.kitaniAnswer ?? "" } }] });
    }
    if (url.includes("chutes")) return jsonRes({ choices: [{ message: { content: opts.chutesAnswer ?? "" } }] });
    throw new Error("unexpected url " + url);
  };
  return { f, calls };
}

const goodAnswer = JSON.stringify({ reads: [
  { symbol: "BTC", bias: "bullish", summary: "BTC holds $50,000.", support: 48500, resistance: 51000, sentiment: "Fearful.", risk: "Volatile." },
  { symbol: "ETH", bias: "neutral", summary: "ETH may hit $9,000 soon.", support: 2900, resistance: 3100, sentiment: "Mixed.", risk: "Chop." },
] });

describe("provider selection", () => {
  it("prefers free Kitani, keeps Chutes as standby, and respects LLM_PROVIDER", () => {
    expect(pickProviders({ KITANI_API_KEY: "a", CHUTES_API_KEY: "b" }).map((p) => p.id)).toEqual(["kitani", "chutes"]);
    expect(pickProviders({ KITANI_API_KEY: "a", CHUTES_API_KEY: "b", LLM_PROVIDER: "chutes" }).map((p) => p.id)).toEqual(["chutes", "kitani"]);
    expect(pickProviders({})).toEqual([]);
  });
});

describe("runPulse", () => {
  it("works with no keys: rule-based reads plus the free SN45 feed", async () => {
    const { f, calls } = mockFetch();
    const r = await runPulse({}, f);
    expect(r.coins).toHaveLength(3);
    expect(r.coins.every((c) => c.readSource === "fallback")).toBe(true);
    expect(r.subnets.find((s) => s.netuid === 132)?.state).toBe("no-key");
    expect(r.subnets.find((s) => s.netuid === 45)?.state).toBe("live");
    expect(calls.some((u) => u.includes("kitani") || u.includes("chutes") || u.includes("desearch"))).toBe(false);
    expect(r.notes[0]).toContain("KITANI_API_KEY");
    const b = r.coins.find((c) => c.market.symbol === "BTC")!;
    expect(b.news.coin.map((e) => e.headline)).toContain("Bitcoin ETF sees record inflows");
  });

  it("uses Kitani SN132 when the free key is set and number-checks the AI", async () => {
    const { f } = mockFetch({ kitaniAnswer: goodAnswer });
    const r = await runPulse({ KITANI_API_KEY: "free" }, f);
    const by = Object.fromEntries(r.coins.map((c) => [c.market.symbol, c]));
    expect(by.BTC.readSource).toBe("kitani");
    expect(by.ETH.readSource).toBe("fallback");
    expect(by.ETH.readNote).toContain("number check");
    expect(r.llm?.netuid).toBe(132);
    expect(r.subnets.find((s) => s.netuid === 132)?.state).toBe("live");
  });

  it("falls over to Chutes when Kitani hits its free-tier limit", async () => {
    const { f, calls } = mockFetch({ kitaniStatus: 429, chutesAnswer: goodAnswer });
    const r = await runPulse({ KITANI_API_KEY: "free", CHUTES_API_KEY: "paid" }, f);
    expect(calls.some((u) => u.includes("chutes"))).toBe(true);
    expect(r.llm?.provider).toBe("chutes");
    expect(r.coins.find((c) => c.market.symbol === "BTC")!.readSource).toBe("chutes");
  });
});

describe("AlphaRidge SN45 parsing", () => {
  it("drops rejected, empty and duplicate headlines", () => {
    const ev = parseAlphaRidgeItems(AR_ITEMS);
    expect(ev.map((e) => e.headline)).toEqual(["Bitcoin ETF sees record inflows", "US Department of Labor: CPI data release", "Liverpool U19s and Porto: result"]);
  });
  it("splits coin-specific and macro news", () => {
    const ev = parseAlphaRidgeItems(AR_ITEMS);
    const b = splitCoinNews(ev, "BTC");
    expect(b.coin).toHaveLength(1);
    expect(b.macro.map((e) => e.headline)).toEqual(["US Department of Labor: CPI data release"]);
    expect(splitCoinNews(ev, "SOL").coin).toHaveLength(0);
  });
});

describe("signed dollar changes", () => {
  const down = { ...btc, price: 48000, change24hPct: -5.3 };
  it("accepts a signed change close to the live 24h move", () => {
    const v = validateRead({ bias: "bearish", summary: "BTC fell -$2,690 (-5.3%) in 24h.", support: 46000, resistance: 50000, sentiment: "", risk: "" }, down);
    expect(v.ok).toBe(true);
  });
  it("still rejects an unsigned wrong price", () => {
    expect(validateRead({ bias: "bearish", summary: "BTC is at $2,690.", support: 46000, resistance: 50000, sentiment: "", risk: "" }, down).ok).toBe(false);
  });
});

describe("rate limiter", () => {
  it("blocks after the limit and recovers after the window", () => {
    const check = createRateLimiter({ limit: 2, windowMs: 1000 });
    expect(check("ip", 0).ok).toBe(true);
    expect(check("ip", 10).ok).toBe(true);
    expect(check("ip", 20).ok).toBe(false);
    expect(check("other", 20).ok).toBe(true);
    expect(check("ip", 1500).ok).toBe(true);
  });
});
