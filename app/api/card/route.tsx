import { ImageResponse } from "next/og";
import { fmtPct, fmtUsd } from "../../../lib/format";

export const runtime = "edge";

const BIAS_COLOR: Record<string, string> = { bullish: "#22c55e", bearish: "#ef4444", neutral: "#eab308" };

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const sym = (q.get("s") ?? "BTC").toUpperCase().slice(0, 5);
  const bias = (q.get("b") ?? "neutral").toLowerCase();
  const price = Number(q.get("p") ?? 0);
  const chg = Number(q.get("c") ?? 0);
  const sup = Number(q.get("sup") ?? 0);
  const res = Number(q.get("res") ?? 0);
  const summary = (q.get("sum") ?? "").slice(0, 340);
  const srcCode = q.get("src") ?? "";
  const src = srcCode === "sn132" ? "Written by Bittensor SN132 (Kitani)" : srcCode === "sn64" ? "Written by Bittensor SN64 (Chutes)" : "Rule-based read";
  const fm = q.get("fm");
  const color = BIAS_COLOR[bias] ?? BIAS_COLOR.neutral;
  const date = new Date().toISOString().slice(0, 10);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(135deg,#05070d 0%,#0d1424 60%,#12091f 100%)", color: "#e5e7eb", padding: 56, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 700, color: "#a78bfa" }}>TAO Pulse</div>
          <div style={{ display: "flex", fontSize: 24, color: "#94a3b8" }}>{"Daily Pulse · " + date}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", marginTop: 36 }}>
          <div style={{ display: "flex", fontSize: 84, fontWeight: 800 }}>{sym}</div>
          <div style={{ display: "flex", flexDirection: "column", marginLeft: 32 }}>
            <div style={{ display: "flex", fontSize: 44, fontWeight: 700 }}>{fmtUsd(price)}</div>
            <div style={{ display: "flex", fontSize: 28, color: chg >= 0 ? "#22c55e" : "#ef4444" }}>{fmtPct(chg) + " 24h"}</div>
          </div>
          <div style={{ display: "flex", marginLeft: "auto", padding: "12px 28px", borderRadius: 999, border: "3px solid " + color, color, fontSize: 34, fontWeight: 700, textTransform: "uppercase" }}>{bias}</div>
        </div>
        <div style={{ display: "flex", fontSize: 30, lineHeight: 1.35, marginTop: 32, color: "#cbd5e1" }}>{summary}</div>
        <div style={{ display: "flex", marginTop: "auto", gap: 24 }}>
          <div style={{ display: "flex", flexDirection: "column", padding: "14px 22px", background: "#111827", borderRadius: 16 }}>
            <div style={{ display: "flex", fontSize: 20, color: "#94a3b8" }}>Support</div>
            <div style={{ display: "flex", fontSize: 32, fontWeight: 700, color: "#22c55e" }}>{fmtUsd(sup)}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", padding: "14px 22px", background: "#111827", borderRadius: 16 }}>
            <div style={{ display: "flex", fontSize: 20, color: "#94a3b8" }}>Resistance</div>
            <div style={{ display: "flex", fontSize: 32, fontWeight: 700, color: "#ef4444" }}>{fmtUsd(res)}</div>
          </div>
          {fm ? (
            <div style={{ display: "flex", flexDirection: "column", padding: "14px 22px", background: "#111827", borderRadius: 16 }}>
              <div style={{ display: "flex", fontSize: 20, color: "#94a3b8" }}>SN50 24h median</div>
              <div style={{ display: "flex", fontSize: 32, fontWeight: 700, color: "#60a5fa" }}>{fmtUsd(Number(fm))}</div>
            </div>
          ) : null}
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", marginLeft: "auto", alignItems: "flex-end" }}>
            <div style={{ display: "flex", fontSize: 20, color: "#a78bfa" }}>{src}</div>
            <div style={{ display: "flex", fontSize: 18, color: "#64748b" }}>Powered by Bittensor subnets · Not financial advice</div>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
