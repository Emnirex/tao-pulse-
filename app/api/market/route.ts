import { NextResponse } from "next/server";
import { fetchMarkets } from "../../../lib/market";
import { clientIp, createRateLimiter } from "../../../lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const limiter = createRateLimiter({ limit: 30, windowMs: 60_000 });

export async function GET(req: Request) {
  if (!limiter(clientIp(req)).ok) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  try {
    return NextResponse.json({ markets: await fetchMarkets(fetch, process.env.COINGECKO_DEMO_API_KEY || undefined) });
  } catch {
    return NextResponse.json({ error: "Market data unavailable" }, { status: 502 });
  }
}
