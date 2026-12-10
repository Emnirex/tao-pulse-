import type { MarketSnapshot } from "../lib/types";
export const btc: MarketSnapshot = { symbol: "BTC", price: 50000, change24hPct: 3.2, high24h: 51000, low24h: 48000, high7d: 52000, low7d: 41000, volume24hUsd: 2e9, source: "binance" };
export const eth: MarketSnapshot = { symbol: "ETH", price: 3000, change24hPct: -4, high24h: 3200, low24h: 2950, high7d: 3600, low7d: 2900, volume24hUsd: 1e9, source: "binance" };
export const sol: MarketSnapshot = { symbol: "SOL", price: 150, change24hPct: 0.5, high24h: 155, low24h: 145, high7d: 170, low7d: 130, volume24hUsd: 5e8, source: "binance" };
export function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}
