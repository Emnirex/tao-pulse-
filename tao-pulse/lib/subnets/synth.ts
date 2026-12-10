import type { Coin, FetchLike, Forecast } from "../types";

/** Bittensor SN50 — Synth. Probabilistic price paths from the subnet's best-scoring miners. Docs: https://docs.synthdata.co */
const SYNTH = "https://api.synthdata.co";

export function parseSynthPercentiles(symbol: Coin, j: any): Forecast | null {
  const steps: Record<string, number>[] | undefined = j?.forecast_future?.percentiles;
  const current = Number(j?.current_price);
  if (!Array.isArray(steps) || steps.length === 0 || !Number.isFinite(current)) return null;
  const last = steps[steps.length - 1];
  const median = Number(last["0.5"]);
  const p05 = Number(last["0.05"]);
  const p95 = Number(last["0.95"]);
  if (![median, p05, p95].every(Number.isFinite)) return null;
  return { symbol, horizon: "24h", currentPrice: current, median, p05, p95 };
}

export async function fetchSynthForecast(symbol: Coin, apiKey: string, f: FetchLike = fetch): Promise<Forecast | null> {
  const res = await f(SYNTH + "/insights/prediction-percentiles?asset=" + symbol + "&horizon=24h", {
    headers: { Authorization: "Apikey " + apiKey },
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Synth HTTP " + res.status);
  return parseSynthPercentiles(symbol, await res.json());
}

export interface SynthLeaderboard { miners: number; scoring: number; topUid: number | null }

export function parseSynthLeaderboard(rows: any): SynthLeaderboard {
  const list: any[] = Array.isArray(rows) ? rows : [];
  const scoring = list.filter((r) => Number(r?.rewards) > 0);
  const top = [...scoring].sort((a, b) => Number(b.rewards) - Number(a.rewards))[0];
  return { miners: list.length, scoring: scoring.length, topUid: top ? Number(top.neuron_uid) : null };
}

/** Public, keyless: the live SN50 miner leaderboard for the 24h prompt. */
export async function fetchSynthLeaderboard(f: FetchLike = fetch): Promise<SynthLeaderboard> {
  const res = await f(SYNTH + "/v2/leaderboard/latest?prompt_name=low", { cache: "no-store" });
  if (!res.ok) throw new Error("Synth leaderboard HTTP " + res.status);
  return parseSynthLeaderboard(await res.json());
}
