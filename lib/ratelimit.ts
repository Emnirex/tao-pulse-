/** Tiny in-memory sliding-window rate limiter (per server instance). */
export function createRateLimiter(opts: { limit: number; windowMs: number }) {
  const hits = new Map<string, number[]>();
  return function check(key: string, now: number = Date.now()): { ok: boolean; remaining: number; retryAfterMs: number } {
    const recent = (hits.get(key) ?? []).filter((t) => now - t < opts.windowMs);
    if (recent.length >= opts.limit) {
      hits.set(key, recent);
      return { ok: false, remaining: 0, retryAfterMs: opts.windowMs - (now - recent[0]) };
    }
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 5000) for (const k of hits.keys()) { hits.delete(k); if (hits.size <= 2500) break; }
    return { ok: true, remaining: opts.limit - recent.length, retryAfterMs: 0 };
  };
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd ? fwd.split(",")[0] : req.headers.get("x-real-ip") ?? "local").trim();
}
