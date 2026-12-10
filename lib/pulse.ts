import type { Bias, Coin, FearGreed, Forecast, MarketSnapshot, NewsEvent, PulseRead, XPost } from "./types";
import type { ChatMessage } from "./subnets/llm";
import { fmtPct, fmtUsd } from "./format";

export interface NewsContext { coin: NewsEvent[]; macro: NewsEvent[] }

function newsLine(e: NewsEvent): string {
  return "- " + e.headline + " [" + e.eventType.replace(/_/g, " ") + (e.verification ? ", " + e.verification : "") + "]";
}

export function buildMessages(
  markets: MarketSnapshot[],
  fg: FearGreed | null,
  forecasts: Partial<Record<Coin, Forecast | null>>,
  posts: Partial<Record<Coin, XPost[]>>,
  news: Partial<Record<Coin, NewsContext>> = {},
): ChatMessage[] {
  const blocks = markets.map((m) => {
    const f = forecasts[m.symbol];
    const p = posts[m.symbol] ?? [];
    const n = news[m.symbol];
    return [
      "## " + m.symbol,
      "price " + m.price + ", 24h change " + m.change24hPct.toFixed(2) + "%",
      "24h range " + m.low24h + " - " + m.high24h + "; 7d range " + m.low7d + " - " + m.high7d,
      "24h volume USD " + Math.round(m.volume24hUsd),
      f ? "Synth SN50 24h forecast: median " + f.median.toFixed(2) + ", 90% band " + f.p05.toFixed(2) + " - " + f.p95.toFixed(2) : "No forecast available",
      p.length ? "Top X posts (last 24h):\n" + p.map((x) => "- @" + x.author + ": " + x.text.slice(0, 220)).join("\n") : "No social data",
      n && n.coin.length ? "AlphaRidge SN45 events about " + m.symbol + ":\n" + n.coin.map(newsLine).join("\n") : "No AlphaRidge events naming " + m.symbol,
    ].join("\n");
  });
  const macro = markets.map((m) => news[m.symbol]?.macro ?? []).flat();
  const macroUnique = [...new Map(macro.map((e) => [e.headline, e])).values()].slice(0, 6);
  return [
    {
      role: "system",
      content:
        "You are a careful crypto market analyst. Write a short plain-English daily read for each coin using ONLY the numbers and events provided. " +
        "Never invent prices. Support must be below the current price and resistance above it, both taken from or near the given ranges or forecast band. " +
        "In the summary, give the 24h change only as a percentage with its sign (e.g. -5.6%), not as a dollar amount. " +
        "Write every price as a dollar amount with a $ sign and thousands separators (e.g. $47,539), never as a bare number. " +
        "Prices are live, so do not say the price \"closed\". Keep each summary under 230 characters and each of sentiment and risk to one short sentence. " +
        "Reply with JSON only, no markdown, in this exact shape: " +
        '{"reads":[{"symbol":"BTC","bias":"bullish|bearish|neutral","summary":"2 sentences","support":number,"resistance":number,"sentiment":"1 sentence","risk":"1 sentence"}]}. ' +
        "This is not financial advice; keep the tone neutral and educational.",
    },
    {
      role: "user",
      content:
        "Fear & Greed index: " + (fg ? fg.value + " (" + fg.label + ")" : "unavailable") + "\n\n" +
        (macroUnique.length ? "AlphaRidge SN45 macro/crypto events today:\n" + macroUnique.map(newsLine).join("\n") + "\n\n" : "") +
        blocks.join("\n\n") +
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

interface DollarFigure { n: number; isChange: boolean }

function dollarFigures(s: string): DollarFigure[] {
  const out: DollarFigure[] = [];
  const re = /([+\-\u2212])?\$\s?(\d[\d,]*(?:\.\d+)?)(\s?[kK])?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    let n = parseFloat(m[2].replace(/,/g, ""));
    if (m[3]) n *= 1000;
    // Look at what comes before a "-" sign: if it ends a number or price ("$47,234-$51,100", "47234 - $51,100"),
    // the dash separates a range and is not a change sign.
    const before = s.slice(0, m.index).replace(/\s+$/, "");
    const afterRange = /[\d]$/.test(before);
    const isChange = Boolean(m[1]) && !afterRange;
    if (Number.isFinite(n)) out.push({ n, isChange });
  }
  return out;
}

interface BareNumber { n: number; isChange: boolean; next: string; priceLike: boolean }

/** Price candidates written without a $ sign, e.g. "47538.97" or "51,100". Skips %, "24h", "7-day", "/10". */
function bareNumbers(s: string): BareNumber[] {
  const out: BareNumber[] = [];
  const re = /(^|[^\w$.,\/])([+\-\u2212]?)(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?![\d,]|\.\d)(\s?(?:%|[a-zA-Z]+|\/))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    const n = parseFloat(m[3].replace(/,/g, ""));
    // Only numbers with decimals, thousands separators, or >= 1000 are treated as prices ("5" or "24" are not).
    const priceLike = /[.,]/.test(m[3]) || n >= 1000;
    if (Number.isFinite(n)) out.push({ n, isChange: Boolean(m[2]), next: (m[4] ?? "").trim(), priceLike });
  }
  return out;
}

function isScaleWord(next: string): boolean {
  return /^(%|h|hr|hrs|hour|hours|d|day|days|w|week|weeks|m|min|mins|month|months|x|\/)/i.test(next);
}

/** Returns a reason if a price figure in the text does not match live data, else null. */
function figureProblem(n: number, isChange: boolean, market: MarketSnapshot): string | null {
  const p = market.price;
  if (n < 1) return null;
  if (isChange) {
    const ref = Math.abs((p * market.change24hPct) / 100);
    return n > Math.max(ref * 1.5, p * 0.03) ? "text quotes a 24h change that does not match live data ($" + n + ")" : null;
  }
  return Math.abs(n - p) / p > MAX_DEVIATION ? "text quotes a price far from live data ($" + n + ")" : null;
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
  const text = summary + " " + sentiment + " " + risk;
  for (const fig of dollarFigures(text)) {
    const why = figureProblem(fig.n, fig.isChange, market);
    if (why) return { ok: false, reason: why };
  }
  for (const fig of bareNumbers(text)) {
    if (!fig.priceLike || isScaleWord(fig.next)) continue;
    const why = figureProblem(fig.n, fig.isChange, market);
    if (why) return { ok: false, reason: why.replace("$", "") };
  }
  return {
    ok: true,
    read: { symbol: market.symbol, bias, summary: summary.slice(0, 500), support, resistance, sentiment: sentiment.slice(0, 300), risk: risk.slice(0, 300) },
  };
}

/** Deterministic read used when no LLM subnet answers or its answer fails the number check. */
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

/** Display tidy-up for AI text: add $ to bare prices, fix "fell -5%" to "fell 5%", soften "closed". */
export function tidyText(s: string, market: MarketSnapshot): string {
  const p = market.price;
  let out = s.replace(/(^|[^\w$.,\/])([+\-\u2212]?)(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?![\d,]|\.\d)(\s?(?:%|[a-zA-Z]+|\/))?/g,
    (all, pre: string, sign: string, num: string, next: string | undefined) => {
      const n = parseFloat(num.replace(/,/g, ""));
      const priceLike = /[.,]/.test(num) || n >= 1000;
      if (!priceLike || isScaleWord((next ?? "").trim()) || sign || !Number.isFinite(n)) return all;
      if (Math.abs(n - p) / p > MAX_DEVIATION) return all;
      const digits = n >= 1000 ? 0 : n >= 10 ? 2 : 4;
      const pretty = "$" + n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
      return pre + pretty + (next ?? "");
    });
  out = out.replace(/\b(fell|dropped|declined|slid|lost|down|rose|gained|climbed|rallied|jumped|up)\s+(?:-|\u2212)(\d)/gi, "$1 $2");
  out = out.replace(/\bclosing\b/gi, "trading").replace(/\bclosed\b/gi, "traded");
  return out;
}

/** Shorten text for the share card at a sentence or word boundary. */
export function shortenForCard(s: string, max = 300): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const sentence = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (sentence > max * 0.4) return cut.slice(0, sentence + 1);
  const space = cut.lastIndexOf(" ");
  return cut.slice(0, space > 0 ? space : max).replace(/[,;:]$/, "") + "…";
}
