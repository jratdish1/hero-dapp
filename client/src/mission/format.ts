/** Numbers people can read. Shared by every Mission Control screen. */

export const usd = (v: number): string =>
  Math.abs(v) >= 1e6
    ? `$${(v / 1e6).toFixed(2)}M`
    : `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const qty = (v: number): string => {
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
  if (v >= 1000) return Math.round(v).toLocaleString("en-US");
  if (v >= 1) return v.toFixed(2);
  return v === 0 ? "0" : v.toPrecision(3);
};

export const pct = (v: number, digits = 1): string => `${Math.abs(v).toFixed(digits)}%`;

export const whole = (v: number): string => Math.round(v).toLocaleString("en-US");

export const shortAddress = (a: string): string => `${a.slice(0, 6)}…${a.slice(-4)}`;

/** "1,250.5" as you type. Drops anything that isn't a digit or the first dot. */
export function groupDigits(text: string): string {
  const m = text.replace(/[^\d.]/g, "").match(/^(\d*)(\.\d*)?/);
  const int = m?.[1] ?? "";
  const frac = m?.[2] ?? "";
  if (!int) return frac ? `0${frac}` : "";
  return BigInt(int).toLocaleString("en-US") + frac;
}

/** Plain decimal string for parsers: "1,250.5" becomes "1250.5". Empty when it isn't a positive number. */
export function plainAmount(text: string): string {
  const s = text.replace(/,/g, "").replace(/\.$/, "");
  return /^\d+(\.\d+)?$/.test(s) && Number(s) > 0 ? s : "";
}

export const toNumber = (text: string): number => Number(plainAmount(text) || 0);

/** Trim a balance to a typed amount without rounding up past what the wallet holds. */
export function floorAmount(v: number, digits = 6): string {
  if (!(v > 0)) return "";
  const shown = v >= 1000 ? 0 : digits;
  const f = 10 ** shown;
  const floored = Math.floor(v * f) / f;
  return floored > 0 ? floored.toFixed(shown).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "") : "";
}
