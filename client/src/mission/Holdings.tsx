import { useId } from "react";
import { pct, qty, usd } from "./format";
import { Move, Token } from "./ui";
import type { Holding } from "./wallet";

export const chainName = (id: number) => (id === 369 ? "PulseChain" : "Base");

const STRIPE: Record<string, string> = { HERO: "#c9942b", VETS: "#a3a9b4", PLS: "#17716c", ETH: "#5f6f8c", WETH: "#46536b", USDC: "#7d441a" };
/** Drawing units across the ribbon, and the thinnest stripe that can still be seen. */
const WIDE = 1000;
const THIN = 4;

/** Stripe edges for the ribbon. To scale, except that tiny holdings are kept wide enough to see. */
export function stripes(values: number[]): { x: number; w: number }[] {
  const total = values.reduce((s, v) => s + v, 0);
  const raw = values.map((v) => Math.max(THIN, (v / total) * WIDE));
  const fit = WIDE / raw.reduce((s, w) => s + w, 0);
  let x = 0;
  return raw.map((r) => {
    const at = { x, w: r * fit };
    x += at.w;
    return at;
  });
}

/** Holdings as a medal ribbon: every stripe is drawn to scale by dollar value. */
export function WalletRibbon({ rows }: { rows: Holding[] }) {
  const weft = useId();
  const priced = rows.filter((r) => r.usd !== null && r.usd > 0);
  const total = priced.reduce((s, r) => s + (r.usd ?? 0), 0);
  if (priced.length < 2 || total <= 0) return null;
  const share = (r: Holding) => ((r.usd ?? 0) / total) * 100;
  const text = priced.map((r) => `${r.symbol}${r.staked ? " staking" : ""} (${chainName(r.chainId)}) ${pct(share(r), 0)}`).join(", ");
  const at = stripes(priced.map((r) => r.usd ?? 0));
  return (
    <svg role="img" aria-label={`Share of your total: ${text}`} className="my-5 block h-14 w-full rounded-sm" viewBox={`0 0 ${WIDE} 56`} preserveAspectRatio="none">
      <defs>
        <pattern id={weft} width="8" height="4" patternUnits="userSpaceOnUse">
          <path d="M0 .5H8" stroke="#000" strokeOpacity=".2" />
          <path d="M0 1.5H8" stroke="#fff" strokeOpacity=".07" />
        </pattern>
      </defs>
      {priced.map((r, i) => (
        <rect key={`${r.chainId}:${r.symbol}:${r.staked ? 1 : 0}`} x={at[i].x} width={at[i].w} height="56" fill={STRIPE[r.symbol] ?? "#7a7f8a"}>
          <title>{`${r.symbol}, ${pct(share(r))}`}</title>
        </rect>
      ))}
      <rect width={WIDE} height="56" fill={`url(#${weft})`} pointerEvents="none" />
    </svg>
  );
}

export function HoldingsTable({ rows }: { rows: Holding[] }) {
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">Token</th>
          <th scope="col">Amount</th>
          <th scope="col">Value</th>
          <th scope="col" className="hide">Today</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={`${r.chainId}:${r.symbol}:${r.staked ? "staked" : "wallet"}`}>
            <td><Token symbol={r.symbol} sub={r.staked ? `${chainName(r.chainId)}, staked` : chainName(r.chainId)} /></td>
            <td>{qty(r.amount)}</td>
            <td>{r.usd === null ? "No price" : usd(r.usd)}</td>
            <td className="hide"><Move value={r.change} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
