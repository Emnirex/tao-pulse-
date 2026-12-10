import { COIN_NAMES, type Coin, type FetchLike, type XPost } from "../types";

/** Bittensor SN22 — Desearch. Decentralized web + X search. Docs: https://www.desearch.ai/docs */
const DESEARCH = "https://api.desearch.ai";

export function parseDesearchPosts(j: any, max = 5): XPost[] {
  const list: any[] = Array.isArray(j) ? j : Array.isArray(j?.data) ? j.data : Array.isArray(j?.results) ? j.results : [];
  return list
    .map((p) => ({
      text: String(p?.text ?? p?.full_text ?? "").replace(/\s+/g, " ").trim(),
      author: String(p?.user?.username ?? p?.username ?? p?.author ?? "unknown"),
      url: typeof p?.url === "string" ? p.url : undefined,
      likes: Number.isFinite(Number(p?.like_count)) ? Number(p.like_count) : undefined,
    }))
    .filter((p) => p.text.length > 0)
    .slice(0, max);
}

export async function fetchXPosts(symbol: Coin, apiKey: string, f: FetchLike = fetch): Promise<XPost[]> {
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString().slice(0, 19) + "Z";
  const q = new URLSearchParams({ query: "$" + symbol + " " + COIN_NAMES[symbol], sort: "Top", start_date: since });
  const res = await f(DESEARCH + "/twitter?" + q.toString(), {
    headers: { Authorization: apiKey, "User-Agent": "tao-pulse/0.1" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Desearch HTTP " + res.status);
  return parseDesearchPosts(await res.json());
}
