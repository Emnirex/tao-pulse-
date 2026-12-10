"use client";
import { useCallback, useEffect, useState } from "react";
import type { CoinPulse, LlmInfo, PulseResponse, SubnetStatus } from "../lib/types";
import { fmtPct, fmtUsd } from "../lib/format";
import { cardQuery } from "../lib/card";

const STATE_LABEL: Record<SubnetStatus["state"], string> = { live: "live", public: "public data", "no-key": "free key needed", error: "error", off: "optional" };

export default function PulseDashboard() {
  const [data, setData] = useState<PulseResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (fresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/pulse" + (fresh ? "?fresh=1" : ""), { cache: "no-store" });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Request failed");
      setData(j);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <section>
      <div className="toolbar">
        <button className="btn" onClick={() => load(true)} disabled={loading}>{loading ? "Reading the market…" : "Generate Daily Pulse"}</button>
        {data && <span className="muted">Updated {new Date(data.generatedAt).toLocaleTimeString()}{data.fearGreed ? " · Fear & Greed " + data.fearGreed.value + " (" + data.fearGreed.label + ")" : ""}</span>}
      </div>
      {error && <div className="alert">{error}</div>}
      {data && (
        <>
          <div className="subnets">
            {data.subnets.map((s) => (
              <div key={s.netuid} className={"subnet " + s.state}>
                <div className="subnet-top"><b>SN{s.netuid} · {s.name}</b><span className="pill">{STATE_LABEL[s.state]}</span></div>
                <div className="muted small">{s.role}</div>
                <div className="small">{s.detail}</div>
              </div>
            ))}
          </div>
          {data.notes.map((n) => <div key={n} className="note">{n}</div>)}
          <div className="grid">{data.coins.map((c) => <CoinCard key={c.market.symbol} c={c} llm={data.llm} />)}</div>
        </>
      )}
      {!data && loading && <div className="muted center">Loading live market data…</div>}
    </section>
  );
}

function CoinCard({ c, llm }: { c: CoinPulse; llm: LlmInfo | null }) {
  const { market: m, read: r, forecast: f } = c;
  const cardUrl = "/api/card?" + cardQuery(c);
  const tweet = "$" + m.symbol + " " + r.bias.toUpperCase() + " at " + fmtUsd(m.price) + " — " + r.summary.slice(0, 160) + " #Bittensor #TAOPulse";
  const isAi = c.readSource !== "fallback";
  const newsItems = [...c.news.coin, ...c.news.macro.filter((e) => !c.news.coin.some((x) => x.headline === e.headline))].slice(0, 6);
  return (
    <article className="card">
      <div className="card-head">
        <div>
          <div className="sym">{m.symbol}</div>
          <div className="price">{fmtUsd(m.price)} <span className={m.change24hPct >= 0 ? "up" : "down"}>{fmtPct(m.change24hPct)}</span></div>
        </div>
        <span className={"bias " + r.bias}>{r.bias}</span>
      </div>
      <div className={"badge " + (isAi ? "sn64" : "fallback")} title={c.readNote ?? ""}>
        {isAi && llm ? "Answered by Bittensor SN" + llm.netuid + " · " + llm.name + " · " + llm.model : "Rule-based fallback" + (c.readNote ? " · " + c.readNote : "")}
      </div>
      <p className="summary">{r.summary}</p>
      <div className="levels">
        <div><span className="muted small">Support</span><b className="up">{fmtUsd(r.support)}</b></div>
        <div><span className="muted small">Resistance</span><b className="down">{fmtUsd(r.resistance)}</b></div>
        <div><span className="muted small">24h range</span><b>{fmtUsd(m.low24h)} – {fmtUsd(m.high24h)}</b></div>
      </div>
      <p className="small"><b>Sentiment:</b> {r.sentiment}</p>
      <p className="small"><b>Risk:</b> {r.risk}</p>
      <div className="forecast">
        <div className="small"><b>SN45 AlphaRidge news</b> <span className="muted">(free, public)</span></div>
        {newsItems.length ? (
          <ul className="news">
            {newsItems.map((e) => (
              <li key={e.headline} className="small">
                {e.headline} <span className="muted">· {e.eventType.replace(/_/g, " ")}{e.verification ? " · " + e.verification : ""}</span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="muted small">No {m.symbol} or macro events in the latest SN45 feed.</div>
        )}
      </div>
      {f ? (
        <div className="forecast">
          <div className="small"><b>SN50 Synth 24h forecast</b> · median {fmtUsd(f.median)}</div>
          <RangeBar low={f.p05} high={f.p95} now={m.price} median={f.median} />
          <div className="muted small">90% band {fmtUsd(f.p05)} – {fmtUsd(f.p95)}</div>
        </div>
      ) : null}
      {c.posts.length > 0 && (
        <details className="posts">
          <summary className="small">X chatter via SN22 Desearch ({c.posts.length})</summary>
          {c.posts.map((p, i) => <p key={i} className="small">@{p.author}: {p.text.slice(0, 200)}</p>)}
        </details>
      )}
      <div className="actions">
        <a className="btn ghost" href={cardUrl} target="_blank" rel="noreferrer">Share card (PNG)</a>
        <a className="btn ghost" href={"https://x.com/intent/post?text=" + encodeURIComponent(tweet)} target="_blank" rel="noreferrer">Post on X</a>
      </div>
      <div className="muted tiny">Data: {m.source}</div>
    </article>
  );
}

function RangeBar({ low, high, now, median }: { low: number; high: number; now: number; median: number }) {
  const span = high - low || 1;
  const pos = (v: number) => Math.min(100, Math.max(0, ((v - low) / span) * 100)) + "%";
  return (
    <div className="range">
      <div className="range-mark now" style={{ left: pos(now) }} title="now" />
      <div className="range-mark med" style={{ left: pos(median) }} title="median" />
    </div>
  );
}
