import { NextResponse } from "next/server";
import { runPulse } from "../../../lib/runPulse";
import { clientIp, createRateLimiter } from "../../../lib/ratelimit";
import type { PulseResponse } from "../../../lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const limiter = createRateLimiter({ limit: 8, windowMs: 60_000 });
const CACHE_MS = 5 * 60_000;
let cache: { at: number; data: PulseResponse } | null = null;

export async function GET(req: Request) {
  const rl = limiter(clientIp(req));
  if (!rl.ok) {
    return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429, headers: { "Retry-After": String(Math.ceil(rl.retryAfterMs / 1000)) } });
  }
  const fresh = new URL(req.url).searchParams.get("fresh") === "1";
  if (cache && !fresh && Date.now() - cache.at < CACHE_MS) {
    return NextResponse.json({ ...cache.data, cached: true });
  }
  try {
    const data = await runPulse({
      KITANI_API_KEY: process.env.KITANI_API_KEY,
      KITANI_MODEL: process.env.KITANI_MODEL,
      LLM_PROVIDER: process.env.LLM_PROVIDER,
      ALPHARIDGE_ENABLED: process.env.ALPHARIDGE_ENABLED,
      CHUTES_API_KEY: process.env.CHUTES_API_KEY,
      CHUTES_MODEL: process.env.CHUTES_MODEL,
      SYNTH_API_KEY: process.env.SYNTH_API_KEY,
      DESEARCH_API_KEY: process.env.DESEARCH_API_KEY,
      COINGECKO_DEMO_API_KEY: process.env.COINGECKO_DEMO_API_KEY,
    });
    cache = { at: Date.now(), data };
    return NextResponse.json(data);
  } catch (err) {
    console.error("pulse failed", err);
    return NextResponse.json({ error: "Live market data is unavailable right now. Please retry shortly." }, { status: 502 });
  }
}
