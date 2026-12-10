"use client";
import { useCallback, useEffect, useState } from "react";
import type { CoinPulse, PulseResponse, SubnetStatus } from "../lib/types";
import { fmtPct, fmtUsd } from "../lib/format";
import { cardQuery } from "../lib/card";

const STATE_LABEL: Record<SubnetStatus["state"], string> = { live: "live", public: "public data", "no-key": "key needed", error: "error" };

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
          <div className="grid">{data.coins.map((c) => <CoinCard key={c.market.symbol} c={c} model={data.model} />)}</div>
        </>
      )}
      {!data && loading && <div className="muted center">Loading live market data…</div>}
    </section>
  );
}

function CoinCard({ c, model }: { c: CoinPulse; model: string | null }) {
  const { market: m, read: r, forecast: f } = c;
  const cardUrl = "/api/card?" + cardQuery(c);
  const tweet = "$" + m.symbol + " " + r.bias.toUpperCase() + " at " + fmtUsd(m.price) + " — " + r.summary.slice(0, 160) + " #Bittensor #TAOPulse";
  return (
    <article className="card">
      <div className="card-head">
        <div>
          <div className="sym">{m.symbol}</div>
          <div className="price">{fmtUsd(m.price)} <span className={m.change24hPct >= 0 ? "up" : "down"}>{fmtPct(m.change24hPct)}</span></div>
        </div>
        <span className={"bias " + r.bias}>{r.bias}</span>
      </div>
      <div className={"badge " + c.readSource} title={c.readNote ?? ""}>
        {c.readSource === "sn64" ? "Answered by Bittensor SN64 · Chutes" + (model ? " · " + model : "") : "Rule-based fallback" + (c.readNote ? " · " + c.readNote : "")}
      </div>
      <p className="summary">{r.summary}</p>
      <div className="levels">
        <div><span className="muted small">Support</span><b className="up">{fmtUsd(r.support)}</b></div>
        <div><span className="muted small">Resistance</span><b className="down">{fmtUsd(r.resistance)}</b></div>
        <div><span className="muted small">24h range</span><b>{fmtUsd(m.low24h)} – {fmtUsd(m.high24h)}</b></div>
      </div>
      <p className="small"><b>Sentiment:</b> {r.sentiment}</p>
      <p className="small"><b>Risk:</b> {r.risk}</p>
      {f ? (
        <div className="forecast">
          <div className="small"><b>SN50 Synth 24h forecast</b> · median {fmtUsd(f.median)}</div>
          <RangeBar low={f.p05} high={f.p95} now={m.price} median={f.median} />
          <div className="muted small">90% band {fmtUsd(f.p05)} – {fmtUsd(f.p95)}</div>
        </div>
      ) : (
        <div className="forecast muted small">SN50 forecast appears here when SYNTH_API_KEY is set.</div>
      )}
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
