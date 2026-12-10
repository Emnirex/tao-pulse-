import type { Bias, Coin, FearGreed, Forecast, MarketSnapshot, PulseRead, XPost } from "./types";
import type { ChatMessage } from "./subnets/chutes";
import { fmtPct, fmtUsd } from "./format";

export function buildMessages(
  markets: MarketSnapshot[],
  fg: FearGreed | null,
  forecasts: Partial<Record<Coin, Forecast | null>>,
  posts: Partial<Record<Coin, XPost[]>>,
): ChatMessage[] {
  const blocks = markets.map((m) => {
    const f = forecasts[m.symbol];
    const p = posts[m.symbol] ?? [];
    return [
      "## " + m.symbol,
      "price " + m.price + ", 24h change " + m.change24hPct.toFixed(2) + "%",
      "24h range " + m.low24h + " - " + m.high24h + "; 7d range " + m.low7d + " - " + m.high7d,
      "24h volume USD " + Math.round(m.volume24hUsd),
      f ? "Synth SN50 24h forecast: median " + f.median.toFixed(2) + ", 90% band " + f.p05.toFixed(2) + " - " + f.p95.toFixed(2) : "No forecast available",
      p.length ? "Top X posts (last 24h):\n" + p.map((x) => "- @" + x.author + ": " + x.text.slice(0, 220)).join("\n") : "No social data",
    ].join("\n");
  });
  return [
    {
      role: "system",
      content:
        "You are a careful crypto market analyst. Write a short plain-English daily read for each coin using ONLY the numbers provided. " +
        "Never invent prices. Support must be below the current price and resistance above it, both taken from or near the given ranges or forecast band. " +
        "Reply with JSON only, no markdown, in this exact shape: " +
        '{"reads":[{"symbol":"BTC","bias":"bullish|bearish|neutral","summary":"2 sentences","support":number,"resistance":number,"sentiment":"1 sentence","risk":"1 sentence"}]}. ' +
        "This is not financial advice; keep the tone neutral and educational.",
    },
    {
      role: "user",
      content:
        "Fear & Greed index: " + (fg ? fg.value + " (" + fg.label + ")" : "unavailable") + "\n\n" + blocks.join("\n\n") +
        "\n\nReturn reads for: " + markets.map((m) => m.symbol).join(", "),
    },
  ];
}

/** Pull the JSON object out of a model answer (handles <think> blocks and code fences). */
export function extractJson(text: string): unknown {
  const cleaned = text.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/```(?:json)?/gi, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("No JSON object in model output");
  return JSON.parse(cleaned.slice(start, end + 1));
}

const BIASES: Bias[] = ["bullish", "bearish", "neutral"];

/** Every dollar figure the model wrote must sit within this band of the live price. */
export const MAX_DEVIATION = 0.25;

function dollarFigures(s: string): number[] {
  const out: number[] = [];
  const re = /\$\s?(\d[\d,]*(?:\.\d+)?)(\s?[kK])?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    let n = parseFloat(m[1].replace(/,/g, ""));
    if (m[2]) n *= 1000;
    if (Number.isFinite(n)) out.push(n);
  }
  return out;
}

export function validateRead(raw: unknown, market: MarketSnapshot): { ok: true; read: PulseRead } | { ok: false; reason: string } {
  if (!raw || typeof raw !== "object") return { ok: false, reason: "not an object" };
  const r = raw as Record<string, unknown>;
  const bias = String(r.bias ?? "").toLowerCase() as Bias;
  if (!BIASES.includes(bias)) return { ok: false, reason: "bad bias" };
  const support = Number(r.support);
  const resistance = Number(r.resistance);
  const p = market.price;
  if (!Number.isFinite(support) || !Number.isFinite(resistance)) return { ok: false, reason: "levels are not numbers" };
  if (support > p * 1.005 || resistance < p * 0.995) return { ok: false, reason: "support/resistance on the wrong side of price" };
  for (const lvl of [support, resistance]) {
    if (Math.abs(lvl - p) / p > MAX_DEVIATION) return { ok: false, reason: "level too far from live price" };
  }
  const summary = String(r.summary ?? "").trim();
  const sentiment = String(r.sentiment ?? "").trim();
  const risk = String(r.risk ?? "").trim();
  if (!summary) return { ok: false, reason: "empty summary" };
  for (const n of dollarFigures(summary + " " + sentiment + " " + risk)) {
    if (n >= 1 && Math.abs(n - p) / p > MAX_DEVIATION) return { ok: false, reason: "text quotes a price far from live data (" + n + ")" };
  }
  return {
    ok: true,
    read: { symbol: market.symbol, bias, summary: summary.slice(0, 500), support, resistance, sentiment: sentiment.slice(0, 300), risk: risk.slice(0, 300) },
  };
}

/** Deterministic read used when SN64 is unavailable or its answer fails the number check. */
export function fallbackRead(m: MarketSnapshot, fg: FearGreed | null, f: Forecast | null): PulseRead {
  const mid7d = (m.high7d + m.low7d) / 2;
  let bias: Bias = "neutral";
  if (m.change24hPct > 1.5 && m.price >= mid7d) bias = "bullish";
  else if (m.change24hPct < -1.5 && m.price <= mid7d) bias = "bearish";
  const support = Math.min(m.low24h, m.price * 0.995);
  const resistance = Math.max(m.high24h, m.price * 1.005);
  const posInRange = m.high7d > m.low7d ? Math.round(((m.price - m.low7d) / (m.high7d - m.low7d)) * 100) : 50;
  const summary =
    m.symbol + " is at " + fmtUsd(m.price) + " (" + fmtPct(m.change24hPct) + " in 24h), sitting " + posInRange +
    "% of the way up its 7-day range. Watch " + fmtUsd(support) + " as support and " + fmtUsd(resistance) + " as resistance.";
  const sentiment = fg ? "Market mood is " + fg.label.toLowerCase() + " (Fear & Greed " + fg.value + ")." : "Sentiment data unavailable.";
  const band = f ? " Synth's 24h 90% band is " + fmtUsd(f.p05) + " to " + fmtUsd(f.p95) + "." : "";
  const risk = "24h swing was " + (((m.high24h - m.low24h) / m.price) * 100).toFixed(1) + "% of price, so size positions for volatility." + band;
  return { symbol: m.symbol, bias, summary, support, resistance, sentiment, risk };
}
