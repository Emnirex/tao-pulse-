import type { CoinPulse } from "./types";
import { shortenForCard } from "./pulse";

/** Build the query string for /api/card from a coin read (stateless share cards). */
export function cardQuery(c: CoinPulse): string {
  const q = new URLSearchParams({
    s: c.market.symbol,
    b: c.read.bias,
    p: String(c.market.price),
    c: c.market.change24hPct.toFixed(2),
    sup: String(Math.round(c.read.support * 100) / 100),
    res: String(Math.round(c.read.resistance * 100) / 100),
    sum: shortenForCard(c.read.summary, 320),
    src: c.readSource === "kitani" ? "sn132" : c.readSource === "chutes" ? "sn64" : "fallback",
  });
  if (c.forecast) {
    q.set("fm", String(Math.round(c.forecast.median * 100) / 100));
    q.set("fl", String(Math.round(c.forecast.p05 * 100) / 100));
    q.set("fh", String(Math.round(c.forecast.p95 * 100) / 100));
  }
  return q.toString();
}
