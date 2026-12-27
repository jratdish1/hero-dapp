/** Small shared pieces for Mission Control pages. */
import { useEffect, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, RefreshCw } from "lucide-react";
import type { Tone } from "./amm";
import { pct } from "./format";

export function Token({ symbol, name, sub }: { symbol: string; name?: ReactNode; sub?: ReactNode }) {
  return (
    <span className="tok">
      {symbol === "HERO" ? (
        <img src="/mission/mark.webp" width={34} height={34} alt="" />
      ) : (
        <i aria-hidden="true" data-token={symbol}>{symbol[0]}</i>
      )}
      <span>
        {name ?? symbol}
        {sub ? <small className="block text-sm text-[var(--dim)]">{sub}</small> : null}
      </span>
    </span>
  );
}

/** A move up or down. Always an arrow and a colour, never colour alone. */
export function Move({ value, digits = 1 }: { value?: number; digits?: number }) {
  if (value === undefined || !Number.isFinite(value)) return <span className="dim">no change data</span>;
  const dir = value > 0.005 ? "up" : value < -0.005 ? "down" : "flat";
  const Icon = dir === "up" ? ArrowUp : ArrowDown;
  return (
    <span className={`num ${dir} whitespace-nowrap`}>
      {dir !== "flat" && <Icon className="mr-0.5 inline h-3.5 w-3.5 align-[-1.5px]" strokeWidth={2.6} aria-hidden="true" />}
      <span className="sr-only">{dir === "up" ? "up " : dir === "down" ? "down " : ""}</span>
      {pct(value, digits)}
    </span>
  );
}

/** A bar filled to a percentage. SVG, because the site's security policy is phasing out inline styles. */
export function Meter({ percent, tone, label, className = "" }: { percent: number; tone?: Tone; label?: string; className?: string }) {
  return (
    <svg className={`meter ${className}`} data-tone={tone} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      <rect width={`${Math.min(100, Math.max(0, percent)).toFixed(2)}%`} height="100%" />
    </svg>
  );
}

/** Points are evenly spaced, so label it with what they are. */
export function Spark({ points, label }: { points: number[]; label: string }) {
  if (points.length < 2) return null;
  const lo = Math.min(...points);
  const hi = Math.max(...points);
  const span = hi - lo || 1;
  const d = points.map((v, i) => `${((i / (points.length - 1)) * 200).toFixed(1)} ${(31 - ((v - lo) / span) * 28).toFixed(1)}`).join("L");
  return (
    <svg className="spark" viewBox="0 0 200 34" preserveAspectRatio="none" role="img" aria-label={label}>
      <path d={`M${d}`} fill="none" stroke={`var(--${points[points.length - 1] >= points[0] ? "up" : "down"})`} strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function ago(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 10) return "just now";
  if (s < 60) return `${s} seconds ago`;
  const m = Math.round(s / 60);
  return m === 1 ? "1 minute ago" : m < 60 ? `${m} minutes ago` : `${Math.round(m / 60)} hours ago`;
}

export function Fresh({ at, onRefresh, busy, what = "Updated" }: { at?: number; onRefresh?: () => void; busy?: boolean; what?: string }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 10_000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <span className="fresh">
      {busy ? "Checking…" : at ? `${what} ${ago(Date.now() - at)}` : "Not loaded yet"}
      {onRefresh && (
        <button type="button" onClick={onRefresh} disabled={busy} aria-label="Refresh">
          <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} aria-hidden="true" />
        </button>
      )}
    </span>
  );
}
