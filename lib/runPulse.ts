import { fetchFearGreed, fetchMarkets } from "./market";
import { buildMessages, extractJson, fallbackRead, validateRead } from "./pulse";
import { chutesChat, DEFAULT_CHUTES_MODEL } from "./subnets/chutes";
import { fetchSynthForecast, fetchSynthLeaderboard } from "./subnets/synth";
import { fetchXPosts } from "./subnets/desearch";
import type { Coin, CoinPulse, FetchLike, Forecast, PulseResponse, SubnetStatus, XPost } from "./types";

export interface PulseEnv {
  CHUTES_API_KEY?: string;
  CHUTES_MODEL?: string;
  SYNTH_API_KEY?: string;
  DESEARCH_API_KEY?: string;
  COINGECKO_DEMO_API_KEY?: string;
}

export async function runPulse(env: PulseEnv, f: FetchLike = fetch): Promise<PulseResponse> {
  const notes: string[] = [];
  const markets = await fetchMarkets(f, env.COINGECKO_DEMO_API_KEY || undefined);
  const symbols = markets.map((m) => m.symbol);

  // SN50 Synth: forecasts with a key, public leaderboard without.
  const forecasts: Partial<Record<Coin, Forecast | null>> = {};
  let synth: SubnetStatus;
  if (env.SYNTH_API_KEY) {
    const res = await Promise.allSettled(symbols.map((s) => fetchSynthForecast(s, env.SYNTH_API_KEY!, f)));
    res.forEach((r, i) => (forecasts[symbols[i]] = r.status === "fulfilled" ? r.value : null));
    const okCount = res.filter((r) => r.status === "fulfilled" && r.value).length;
    synth = okCount
      ? { netuid: 50, name: "Synth", role: "24h price forecast", state: "live", detail: okCount + "/" + symbols.length + " forecasts from top SN50 miners" }
      : { netuid: 50, name: "Synth", role: "24h price forecast", state: "error", detail: "Forecast request failed" };
  } else {
    try {
      const lb = await fetchSynthLeaderboard(f);
      synth = { netuid: 50, name: "Synth", role: "24h price forecast", state: "public", detail: "No SYNTH_API_KEY: showing live leaderboard only (" + lb.scoring + " scoring miners" + (lb.topUid !== null ? ", top UID " + lb.topUid : "") + ")" };
    } catch {
      synth = { netuid: 50, name: "Synth", role: "24h price forecast", state: "no-key", detail: "Add SYNTH_API_KEY to show forecasts" };
    }
  }

  // SN22 Desearch: X chatter.
  const posts: Partial<Record<Coin, XPost[]>> = {};
  let desearch: SubnetStatus;
  if (env.DESEARCH_API_KEY) {
    const res = await Promise.allSettled(symbols.map((s) => fetchXPosts(s, env.DESEARCH_API_KEY!, f)));
    res.forEach((r, i) => (posts[symbols[i]] = r.status === "fulfilled" ? r.value : []));
    const ok = res.filter((r) => r.status === "fulfilled").length;
    desearch = ok
      ? { netuid: 22, name: "Desearch", role: "X sentiment feed", state: "live", detail: ok + "/" + symbols.length + " live X searches" }
      : { netuid: 22, name: "Desearch", role: "X sentiment feed", state: "error", detail: "X search failed" };
  } else {
    desearch = { netuid: 22, name: "Desearch", role: "X sentiment feed", state: "no-key", detail: "Add DESEARCH_API_KEY to include live X chatter" };
  }

  const fearGreed = await fetchFearGreed(f);

  // SN64 Chutes: the Daily Pulse itself.
  const model = env.CHUTES_MODEL || DEFAULT_CHUTES_MODEL;
  let rawReads: unknown[] = [];
  let chutes: SubnetStatus;
  if (env.CHUTES_API_KEY) {
    try {
      const answer = await chutesChat({ apiKey: env.CHUTES_API_KEY, model, messages: buildMessages(markets, fearGreed, forecasts, posts), fetchImpl: f });
      const parsed = extractJson(answer) as { reads?: unknown[] };
      rawReads = Array.isArray(parsed?.reads) ? parsed.reads : [];
      chutes = { netuid: 64, name: "Chutes", role: "LLM analyst", state: "live", detail: "Answered by " + model };
    } catch (err) {
      chutes = { netuid: 64, name: "Chutes", role: "LLM analyst", state: "error", detail: (err as Error).message.slice(0, 160) };
      notes.push("SN64 did not answer, so every read below is the rule-based fallback.");
    }
  } else {
    chutes = { netuid: 64, name: "Chutes", role: "LLM analyst", state: "no-key", detail: "Add CHUTES_API_KEY to get AI reads" };
    notes.push("CHUTES_API_KEY is not set, so reads are rule-based. Add the key to let Bittensor SN64 write them.");
  }

  const coins: CoinPulse[] = markets.map((m) => {
    const forecast = forecasts[m.symbol] ?? null;
    const raw = rawReads.find((r) => String((r as any)?.symbol ?? "").toUpperCase() === m.symbol);
    if (raw) {
      const v = validateRead(raw, m);
      if (v.ok) return { market: m, read: v.read, readSource: "sn64", forecast, posts: posts[m.symbol] ?? [] };
      return { market: m, read: fallbackRead(m, fearGreed, forecast), readSource: "fallback", readNote: "SN64 answer failed the number check (" + v.reason + ")", forecast, posts: posts[m.symbol] ?? [] };
    }
    return { market: m, read: fallbackRead(m, fearGreed, forecast), readSource: "fallback", readNote: env.CHUTES_API_KEY && chutes.state === "live" ? "SN64 skipped this coin" : undefined, forecast, posts: posts[m.symbol] ?? [] };
  });

  return {
    generatedAt: new Date().toISOString(),
    fearGreed,
    model: chutes.state === "live" ? model : null,
    coins,
    subnets: [chutes, synth, desearch],
    notes,
  };
}
