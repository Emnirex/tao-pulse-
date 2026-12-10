import { describe, expect, it } from "vitest";
import { parseSynthLeaderboard, parseSynthPercentiles } from "../lib/subnets/synth";
import { parseDesearchPosts } from "../lib/subnets/desearch";
import { parseBinance } from "../lib/market";

describe("Synth SN50 parsing", () => {
  it("reads the last 24h percentile step", () => {
    const f = parseSynthPercentiles("BTC", { current_price: 100, forecast_future: { percentiles: [{ "0.05": 100, "0.5": 100, "0.95": 100 }, { "0.05": 90, "0.5": 101, "0.95": 112 }] } });
    expect(f).toEqual({ symbol: "BTC", horizon: "24h", currentPrice: 100, median: 101, p05: 90, p95: 112 });
  });
  it("returns null on malformed data", () => {
    expect(parseSynthPercentiles("BTC", { foo: 1 })).toBeNull();
  });
  it("summarises the public leaderboard", () => {
    const lb = parseSynthLeaderboard([{ neuron_uid: 1, rewards: 0 }, { neuron_uid: 7, rewards: 0.4 }, { neuron_uid: 9, rewards: 0.2 }]);
    expect(lb).toEqual({ miners: 3, scoring: 2, topUid: 7 });
  });
});

describe("Desearch SN22 parsing", () => {
  it("handles array responses and trims to max", () => {
    const posts = parseDesearchPosts([{ text: "BTC  looks strong", user: { username: "a" }, like_count: 5 }, { text: "" }, { text: "x", user: { username: "b" } }], 1);
    expect(posts).toEqual([{ text: "BTC looks strong", author: "a", url: undefined, likes: 5 }]);
  });
  it("handles wrapped responses", () => {
    expect(parseDesearchPosts({ data: [{ text: "hi", username: "z" }] })[0].author).toBe("z");
  });
});

describe("Binance parsing", () => {
  it("computes 7d range from daily klines", () => {
    const s = parseBinance("ETH", { lastPrice: "3000", priceChangePercent: "1.5", highPrice: "3100", lowPrice: "2900", quoteVolume: "1000" }, [[0, "1", "3300", "2800"], [0, "1", "3200", "2700"]]);
    expect(s.high7d).toBe(3300);
    expect(s.low7d).toBe(2700);
    expect(s.price).toBe(3000);
  });
});
