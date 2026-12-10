import { describe, expect, it } from "vitest";
import { runPulse } from "../lib/runPulse";
import { createRateLimiter } from "../lib/ratelimit";
import { jsonRes } from "./fixtures";
import type { FetchLike } from "../lib/types";

const PRICES: Record<string, number> = { BTCUSDT: 50000, ETHUSDT: 3000, SOLUSDT: 150 };

function mockFetch(opts: { chutesAnswer?: string; chutesStatus?: number } = {}): { f: FetchLike; calls: string[] } {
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
    if (url.includes("prediction-percentiles")) {
      const sym = /asset=([A-Z]+)/.exec(url)![1];
      const p = PRICES[sym + "USDT"];
      expect((init?.headers as Record<string, string>).Authorization).toBe("Apikey test-synth");
      return jsonRes({ current_price: p, forecast_future: { percentiles: [{ "0.05": p * 0.95, "0.5": p * 1.01, "0.95": p * 1.06 }] } });
    }
    if (url.includes("desearch")) return jsonRes([{ text: "bullish vibes", user: { username: "trader" } }]);
    if (url.includes("chutes")) {
      if (opts.chutesStatus) return new Response("nope", { status: opts.chutesStatus });
      return jsonRes({ choices: [{ message: { content: opts.chutesAnswer ?? "" } }] });
    }
    throw new Error("unexpected url " + url);
  };
  return { f, calls };
}

describe("runPulse", () => {
  it("falls back gracefully with no keys and never calls keyed subnets", async () => {
    const { f, calls } = mockFetch();
    const r = await runPulse({}, f);
    expect(r.coins).toHaveLength(3);
    expect(r.coins.every((c) => c.readSource === "fallback")).toBe(true);
    expect(r.subnets.find((s) => s.netuid === 64)?.state).toBe("no-key");
    expect(r.subnets.find((s) => s.netuid === 50)?.state).toBe("public");
    expect(calls.some((u) => u.includes("chutes") || u.includes("desearch"))).toBe(false);
    expect(r.notes[0]).toContain("CHUTES_API_KEY");
  });

  it("uses all three subnets when keys are set and number-checks the AI", async () => {
    const answer = JSON.stringify({ reads: [
      { symbol: "BTC", bias: "bullish", summary: "BTC holds $50,000.", support: 48500, resistance: 51000, sentiment: "Fearful.", risk: "Volatile." },
      { symbol: "ETH", bias: "neutral", summary: "ETH may hit $9,000 soon.", support: 2900, resistance: 3100, sentiment: "Mixed.", risk: "Chop." },
    ] });
    const { f } = mockFetch({ chutesAnswer: answer });
    const r = await runPulse({ CHUTES_API_KEY: "k", SYNTH_API_KEY: "test-synth", DESEARCH_API_KEY: "d" }, f);
    const by = Object.fromEntries(r.coins.map((c) => [c.market.symbol, c]));
    expect(by.BTC.readSource).toBe("sn64");
    expect(by.ETH.readSource).toBe("fallback");
    expect(by.ETH.readNote).toContain("number check");
    expect(by.SOL.readSource).toBe("fallback");
    expect(by.BTC.forecast?.median).toBeCloseTo(50500);
    expect(by.BTC.posts[0].author).toBe("trader");
    expect(r.subnets.map((s) => s.state)).toEqual(["live", "live", "live"]);
  });

  it("survives a Chutes outage", async () => {
    const { f } = mockFetch({ chutesStatus: 503 });
    const r = await runPulse({ CHUTES_API_KEY: "k" }, f);
    expect(r.subnets[0].state).toBe("error");
    expect(r.coins.every((c) => c.readSource === "fallback")).toBe(true);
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
