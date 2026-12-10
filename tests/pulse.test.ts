import { describe, expect, it } from "vitest";
import { buildMessages, extractJson, fallbackRead, validateRead } from "../lib/pulse";
import { btc, eth, sol } from "./fixtures";

describe("validateRead (number check)", () => {
  const good = { symbol: "BTC", bias: "Bullish", summary: "BTC reclaimed $50K and holds above $48,000.", support: 48000, resistance: 52000, sentiment: "Fearful.", risk: "Fed day." };
  it("accepts a read whose numbers match live data", () => {
    const v = validateRead(good, btc);
    expect(v.ok).toBe(true);
    if (v.ok) expect(v.read.bias).toBe("bullish");
  });
  it("rejects levels on the wrong side of price", () => {
    expect(validateRead({ ...good, support: 53000 }, btc).ok).toBe(false);
  });
  it("rejects hallucinated prices in the text", () => {
    const v = validateRead({ ...good, summary: "BTC is heading to $95,000 next." }, btc);
    expect(v.ok).toBe(false);
  });
  it("rejects bad bias values", () => {
    expect(validateRead({ ...good, bias: "moon" }, btc).ok).toBe(false);
  });
});

describe("extractJson", () => {
  it("strips think blocks and code fences", () => {
    const out = extractJson('<think>hmm {not json}</think>\n```json\n{"reads":[{"symbol":"BTC"}]}\n```') as any;
    expect(out.reads[0].symbol).toBe("BTC");
  });
  it("throws when there is no JSON", () => {
    expect(() => extractJson("no json here")).toThrow();
  });
});

describe("fallbackRead", () => {
  it("derives bias and keeps levels around price", () => {
    expect(fallbackRead(btc, null, null).bias).toBe("bullish");
    expect(fallbackRead(eth, null, null).bias).toBe("bearish");
    const r = fallbackRead(sol, { value: 10, label: "Extreme Fear" }, null);
    expect(r.bias).toBe("neutral");
    expect(r.support).toBeLessThan(sol.price);
    expect(r.resistance).toBeGreaterThan(sol.price);
    expect(r.sentiment).toContain("extreme fear");
  });
  it("always passes its own number check", () => {
    for (const m of [btc, eth, sol]) expect(validateRead(fallbackRead(m, null, null), m).ok).toBe(true);
  });
});

describe("buildMessages", () => {
  it("includes every coin and the forecast when present", () => {
    const msgs = buildMessages([btc, eth], null, { BTC: { symbol: "BTC", horizon: "24h", currentPrice: 50000, median: 50500, p05: 47000, p95: 54000 } }, {});
    expect(msgs[1].content).toContain("## BTC");
    expect(msgs[1].content).toContain("## ETH");
    expect(msgs[1].content).toContain("Synth SN50 24h forecast");
  });
});
