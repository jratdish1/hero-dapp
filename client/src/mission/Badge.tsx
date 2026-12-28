import { BADGES } from "./landingContent";
import type { Rank } from "./ranks";

/** Rank insignia. A Private wears none, so it shows the pay grade instead. */
export function RankBadge({ rank, className = "" }: { rank: Rank; className?: string }) {
  const parts = BADGES[rank.name];
  return (
    <svg viewBox="0 0 100 100" className={className} fill="currentColor" aria-hidden="true">
      {parts.length > 0 ? parts.map((p, i) => <path key={i} d={p.d} transform={p.t} />) : <text x="50" y="62" textAnchor="middle" fontSize="34" fontWeight="800">{rank.grade}</text>}
    </svg>
  );
}
