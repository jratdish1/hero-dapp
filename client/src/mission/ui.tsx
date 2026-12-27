/** Small shared pieces for Mission Control pages. */
import { useEffect, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ExternalLink, RefreshCw } from "lucide-react";
import type { Tone } from "./amm";
import { groupDigits, pct } from "./format";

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

/** A number box. `value` is the plain figure for the contract, "1250.5". The person sees "1,250.5". */
export function AmountField({ id, label, unit, value, onChange, note, under, disabled, onShare }: {
  id: string;
  label: string;
  unit: string;
  value: string;
  onChange: (plain: string) => void;
  /** Right of the label: usually the balance. */
  note?: ReactNode;
  under?: ReactNode;
  disabled?: boolean;
  /** Given, it adds the 25%, 50%, 75% and Max buttons. */
  onShare?: (percent: 25 | 50 | 75 | 100) => void;
}) {
  return (
    <div className="field">
      <div>
        <label htmlFor={id}>{label}</label>
        {note && <span className="lab num">{note}</span>}
      </div>
      <div>
        <input id={id} inputMode="decimal" autoComplete="off" placeholder="0" disabled={disabled} value={groupDigits(value)} onChange={(e) => onChange(groupDigits(e.target.value).replace(/,/g, ""))} />
        <span className="unit">{unit}</span>
      </div>
      {under && <span className="lab num">{under}</span>}
      {onShare && (
        <div className="quick">
          {([25, 50, 75, 100] as const).map((p) => (
            <button key={p} type="button" disabled={disabled} onClick={() => onShare(p)}>{p === 100 ? "Max" : `${p}%`}</button>
          ))}
        </div>
      )}
    </div>
  );
}

/** One choice from a few. Used for tabs and filters. */
export function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>{text}</button>
      ))}
    </div>
  );
}

/** A link that leaves the site. */
export function Out({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} className={className} target="_blank" rel="noopener noreferrer">
      {children}
      <ExternalLink className="ml-1 inline h-4 w-4 align-[-2px]" aria-hidden="true" />
    </a>
  );
}
