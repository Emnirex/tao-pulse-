export function fmtUsd(n: number): string {
  if (!Number.isFinite(n)) return "-";
  const digits = n >= 1000 ? 0 : n >= 10 ? 2 : 4;
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
export function fmtPct(n: number): string {
  if (!Number.isFinite(n)) return "-";
  return (n >= 0 ? "+" : "") + n.toFixed(2) + "%";
}
