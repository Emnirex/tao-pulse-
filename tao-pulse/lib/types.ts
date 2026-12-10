export type Coin = "BTC" | "ETH" | "SOL";
export const COINS: Coin[] = ["BTC", "ETH", "SOL"];
export const COIN_NAMES: Record<Coin, string> = { BTC: "Bitcoin", ETH: "Ethereum", SOL: "Solana" };

export interface MarketSnapshot {
  symbol: Coin;
  price: number;
  change24hPct: number;
  high24h: number;
  low24h: number;
  high7d: number;
  low7d: number;
  volume24hUsd: number;
  source: "binance" | "coingecko";
}

export interface FearGreed { value: number; label: string }

export type Bias = "bullish" | "bearish" | "neutral";

export interface PulseRead {
  symbol: Coin;
  bias: Bias;
  summary: string;
  support: number;
  resistance: number;
  sentiment: string;
  risk: string;
}

export interface Forecast {
  symbol: Coin;
  horizon: "24h";
  currentPrice: number;
  median: number;
  p05: number;
  p95: number;
}

export interface XPost { text: string; author: string; url?: string; likes?: number }

export type SubnetState = "live" | "no-key" | "error" | "public";

export interface SubnetStatus {
  netuid: number;
  name: string;
  role: string;
  state: SubnetState;
  detail: string;
}

export interface CoinPulse {
  market: MarketSnapshot;
  read: PulseRead;
  readSource: "sn64" | "fallback";
  readNote?: string;
  forecast: Forecast | null;
  posts: XPost[];
}

export interface PulseResponse {
  generatedAt: string;
  fearGreed: FearGreed | null;
  model: string | null;
  coins: CoinPulse[];
  subnets: SubnetStatus[];
  notes: string[];
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
