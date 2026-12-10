import { describe, expect, it } from "vitest";
import { shortenForCard, tidyText, validateRead } from "../lib/pulse";

const btc = { symbol: "BTC" as const, price: 47538.97, change24hPct: -5.98, high24h: 51100.24, low24h: 47294.18, high7d: 53637.54, low7d: 40832.87, volume24hUsd: 2e9, source: "binance" as const };
const base = { bias: "bearish", support: 47294.18, resistance: 51100.24, sentiment: "Extreme Fear at 5.", risk: "Break below support possible." };

describe("number check on bare numbers (real Kitani output style)", () => {
  it("accepts bare prices that match live data, plus small counts and percentages", () => {
    const s = "BTC fell -5.98% over the past 24 hours, trading near the bottom of its daily range at 47538.97 amid an Extreme Fear sentiment reading of 5. The 7-day range of 40832.87–53637.54 shows volatility.";
    expect(validateRead({ ...base, summary: s }, btc).ok).toBe(true);
  });
  it("rejects a bare hallucinated price", () => {
    const v = validateRead({ ...base, summary: "BTC is heading to 95000 next." }, btc);
    expect(v.ok).toBe(false);
  });
  it("rejects a bare hallucinated level with commas", () => {
    expect(validateRead({ ...base, risk: "Support sits at 30,000." }, btc).ok).toBe(false);
  });
});

describe("tidyText", () => {
  it("adds $ to bare prices and fixes double signs", () => {
    const s = tidyText("BTC fell -5.98%, closing near 47538.97. Range 40832.87–53637.54.", btc);
    expect(s).toContain("fell 5.98%");
    expect(s).toContain("trading near $47,539");
    expect(s).toContain("$40,833");
    expect(s).not.toContain("closing");
  });
  it("leaves percentages and existing $ amounts alone", () => {
    expect(tidyText("Up 3% in 24h; price $47,500.", btc)).toBe("Up 3% in 24h; price $47,500.");
  });
});

describe("shortenForCard", () => {
  it("cuts at a sentence end when possible", () => {
    const s = "First sentence is here and fairly long. Second sentence continues for a while and keeps going on.";
    expect(shortenForCard(s, 60)).toBe("First sentence is here and fairly long.");
  });
  it("returns short text unchanged", () => {
    expect(shortenForCard("short", 60)).toBe("short");
  });
});

describe("dollar ranges are not changes", () => {
  it("accepts hyphen and en-dash price ranges", () => {
    for (const s of ["BTC trades in a $47,234-$51,100 range.", "BTC trades in a $47,234\u2013$51,100 range.", "BTC trades in a $47,234 - $51,100 range."]) {
      expect(validateRead({ ...base, summary: s }, btc).ok, s).toBe(true);
    }
  });
  it("still treats a leading -$ as a change", () => {
    expect(validateRead({ ...base, summary: "BTC fell -$2,690 today." }, btc).ok).toBe(true);
  });
});
