import { fetchFearGreed, fetchMarkets } from "./market";
import { buildMessages, extractJson, fallbackRead, tidyText, validateRead, type NewsContext } from "./pulse";
import {
  chatCompletion, DEFAULT_CHUTES_MODEL, DEFAULT_KITANI_MODEL, CHUTES_URL, KITANI_URL, type LlmProvider,
} from "./subnets/llm";
import { fetchSynthForecast, fetchSynthLeaderboard } from "./subnets/synth";
import { fetchXPosts } from "./subnets/desearch";
import { fetchAlphaRidgeEvents, splitCoinNews } from "./subnets/alpharidge";
import type { Coin, CoinPulse, FetchLike, Forecast, LlmInfo, PulseResponse, ReadSource, SubnetStatus, XPost } from "./types";

export interface PulseEnv {
  KITANI_API_KEY?: string;
  KITANI_MODEL?: string;
  /** auto (default): Kitani first, then Chutes. Or force one provider. */
  LLM_PROVIDER?: string;
  CHUTES_API_KEY?: string;
  CHUTES_MODEL?: string;
  SYNTH_API_KEY?: string;
  DESEARCH_API_KEY?: string;
  /** Set to "off" to skip the public SN45 feed. */
  ALPHARIDGE_ENABLED?: string;
  COINGECKO_DEMO_API_KEY?: string;
}

export function pickProviders(env: PulseEnv): LlmProvider[] {
  const kitani: LlmProvider | null = env.KITANI_API_KEY
    ? { id: "kitani", netuid: 132, name: "Kitani", url: KITANI_URL, model: env.KITANI_MODEL || DEFAULT_KITANI_MODEL, apiKey: env.KITANI_API_KEY, free: true, extraBody: { response_format: { type: "json_object" } } }
    : null;
  const chutes: LlmProvider | null = env.CHUTES_API_KEY
    ? { id: "chutes", netuid: 64, name: "Chutes", url: CHUTES_URL, model: env.CHUTES_MODEL || DEFAULT_CHUTES_MODEL, apiKey: env.CHUTES_API_KEY, free: false }
    : null;
  const pref = (env.LLM_PROVIDER || "auto").toLowerCase();
  const order = pref === "chutes" ? [chutes, kitani] : [kitani, chutes];
  return order.filter((p): p is LlmProvider => p !== null);
}

export async function runPulse(env: PulseEnv, f: FetchLike = fetch): Promise<PulseResponse> {
  const notes: string[] = [];
  const markets = await fetchMarkets(f, env.COINGECKO_DEMO_API_KEY || undefined);
  const symbols = markets.map((m) => m.symbol);

  // Run the independent subnet calls in parallel.
  const synthPromise = (async (): Promise<{ status: SubnetStatus; forecasts: Partial<Record<Coin, Forecast | null>> }> => {
    const forecasts: Partial<Record<Coin, Forecast | null>> = {};
    if (env.SYNTH_API_KEY) {
      const res = await Promise.allSettled(symbols.map((s) => fetchSynthForecast(s, env.SYNTH_API_KEY!, f)));
      res.forEach((r, i) => (forecasts[symbols[i]] = r.status === "fulfilled" ? r.value : null));
      const ok = res.filter((r) => r.status === "fulfilled" && r.value).length;
      return {
        forecasts,
        status: ok
          ? { netuid: 50, name: "Synth", role: "24h price forecast (optional, paid)", state: "live", detail: ok + "/" + symbols.length + " forecasts from top SN50 miners" }
          : { netuid: 50, name: "Synth", role: "24h price forecast (optional, paid)", state: "error", detail: "Forecast request failed" },
      };
    }
    try {
      const lb = await fetchSynthLeaderboard(f);
      return { forecasts, status: { netuid: 50, name: "Synth", role: "24h price forecast (optional, paid)", state: "public", detail: "No SYNTH_API_KEY: public SN50 leaderboard only (" + lb.scoring + " scoring miners)" } };
    } catch {
      return { forecasts, status: { netuid: 50, name: "Synth", role: "24h price forecast (optional, paid)", state: "off", detail: "Optional paid add-on, not configured" } };
    }
  })();

  const desearchPromise = (async (): Promise<{ status: SubnetStatus; posts: Partial<Record<Coin, XPost[]>> }> => {
    const posts: Partial<Record<Coin, XPost[]>> = {};
    if (!env.DESEARCH_API_KEY) {
      return { posts, status: { netuid: 22, name: "Desearch", role: "X sentiment feed (optional, paid)", state: "off", detail: "Optional paid add-on, not configured" } };
    }
    const res = await Promise.allSettled(symbols.map((s) => fetchXPosts(s, env.DESEARCH_API_KEY!, f)));
    res.forEach((r, i) => (posts[symbols[i]] = r.status === "fulfilled" ? r.value : []));
    const ok = res.filter((r) => r.status === "fulfilled").length;
    return {
      posts,
      status: ok
        ? { netuid: 22, name: "Desearch", role: "X sentiment feed (optional, paid)", state: "live", detail: ok + "/" + symbols.length + " live X searches" }
        : { netuid: 22, name: "Desearch", role: "X sentiment feed (optional, paid)", state: "error", detail: "X search failed" },
    };
  })();

  const newsPromise = (async (): Promise<{ status: SubnetStatus; news: Partial<Record<Coin, NewsContext>> }> => {
    const news: Partial<Record<Coin, NewsContext>> = {};
    if ((env.ALPHARIDGE_ENABLED || "").toLowerCase() === "off") {
      return { news, status: { netuid: 45, name: "AlphaRidge", role: "verified news events", state: "off", detail: "Disabled with ALPHARIDGE_ENABLED=off" } };
    }
    try {
      const events = await fetchAlphaRidgeEvents(f);
      let matched = 0;
      for (const s of symbols) {
        const split = splitCoinNews(events, s);
        news[s] = { coin: split.coin, macro: split.macro };
        matched += split.coin.length;
      }
      const macro = news[symbols[0]]?.macro.length ?? 0;
      return {
        news,
        status: {
          netuid: 45, name: "AlphaRidge", role: "verified news events (free, no key)", state: "live",
          detail: "Scanned " + events.length + " live SN45 events: " + matched + " naming a coin, " + macro + " macro/crypto",
        },
      };
    } catch (err) {
      return { news, status: { netuid: 45, name: "AlphaRidge", role: "verified news events (free, no key)", state: "error", detail: (err as Error).message.slice(0, 120) } };
    }
  })();

  const fgPromise = fetchFearGreed(f);
  const [synth, desearch, newsRes, fearGreed] = await Promise.all([synthPromise, desearchPromise, newsPromise, fgPromise]);

  // LLM subnet: Kitani SN132 (free) by default, Chutes SN64 (paid) optional.
  const providers = pickProviders(env);
  let rawReads: unknown[] = [];
  let answered: LlmProvider | null = null;
  const errors: string[] = [];
  for (const p of providers) {
    try {
      const answer = await chatCompletion(p, buildMessages(markets, fearGreed, synth.forecasts, desearch.posts, newsRes.news), f);
      const parsed = extractJson(answer) as { reads?: unknown[] };
      rawReads = Array.isArray(parsed?.reads) ? parsed.reads : Array.isArray(parsed) ? (parsed as unknown[]) : [];
      answered = p;
      break;
    } catch (err) {
      errors.push((err as Error).message.slice(0, 140));
    }
  }

  const llmStatus: SubnetStatus[] = [];
  const kitaniTried = providers.find((p) => p.id === "kitani");
  const chutesTried = providers.find((p) => p.id === "chutes");
  llmStatus.push(
    answered?.id === "kitani"
      ? { netuid: 132, name: "Kitani", role: "LLM analyst (free tier)", state: "live", detail: "Answered by " + answered.model }
      : kitaniTried
        ? { netuid: 132, name: "Kitani", role: "LLM analyst (free tier)", state: "error", detail: errors[providers.indexOf(kitaniTried)] ?? "No answer" }
        : { netuid: 132, name: "Kitani", role: "LLM analyst (free tier)", state: "no-key", detail: "Add free KITANI_API_KEY (kitani.ai, no card) for AI reads" },
  );
  llmStatus.push(
    answered?.id === "chutes"
      ? { netuid: 64, name: "Chutes", role: "LLM analyst (optional, paid)", state: "live", detail: "Answered by " + answered.model }
      : chutesTried
        ? { netuid: 64, name: "Chutes", role: "LLM analyst (optional, paid)", state: answered ? "off" : "error", detail: answered ? "Standby (Kitani answered)" : errors[providers.indexOf(chutesTried)] ?? "No answer" }
        : { netuid: 64, name: "Chutes", role: "LLM analyst (optional, paid)", state: "off", detail: "Optional paid add-on, not configured" },
  );

  if (!providers.length) notes.push("No LLM key is set, so reads are rule-based. Add a free KITANI_API_KEY (Bittensor SN132) to get AI-written reads.");
  else if (!answered) notes.push("The LLM subnet did not answer (" + errors.join("; ") + "), so every read below is the rule-based fallback.");

  const label = answered ? "SN" + answered.netuid : "LLM";
  const coins: CoinPulse[] = markets.map((m) => {
    const forecast = synth.forecasts[m.symbol] ?? null;
    const n = newsRes.news[m.symbol] ?? { coin: [], macro: [] };
    const raw = rawReads.find((r) => String((r as any)?.symbol ?? "").toUpperCase() === m.symbol);
    const base = { market: m, forecast, posts: desearch.posts[m.symbol] ?? [], news: { coin: n.coin, macro: n.macro } };
    if (raw && answered) {
      const v = validateRead(raw, m);
      if (v.ok) {
        const t = v.read;
        return { ...base, read: { ...t, summary: tidyText(t.summary, m), sentiment: tidyText(t.sentiment, m), risk: tidyText(t.risk, m) }, readSource: answered.id as ReadSource };
      }
      return { ...base, read: fallbackRead(m, fearGreed, forecast), readSource: "fallback", readNote: label + " answer failed the number check (" + v.reason + ")" };
    }
    return { ...base, read: fallbackRead(m, fearGreed, forecast), readSource: "fallback", readNote: answered ? label + " skipped this coin" : undefined };
  });

  const llm: LlmInfo | null = answered ? { provider: answered.id, netuid: answered.netuid, name: answered.name, model: answered.model } : null;
  return {
    generatedAt: new Date().toISOString(),
    fearGreed,
    llm,
    coins,
    subnets: [...llmStatus, newsRes.status, synth.status, desearch.status],
    notes,
  };
}
