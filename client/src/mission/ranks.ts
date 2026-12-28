/** HERO Cards rank ladder, by how much HERO a wallet holds. Same thresholds as the NFT Collection page. */
export interface Rank {
  name: string;
  grade: string;
  need: number;
}

export const RANKS: readonly Rank[] = [
  { name: "Private", grade: "E-1", need: 1_000 },
  { name: "Corporal", grade: "E-4", need: 10_000 },
  { name: "Sergeant", grade: "E-5", need: 50_000 },
  { name: "Lieutenant", grade: "O-2", need: 250_000 },
  { name: "Colonel", grade: "O-6", need: 1_000_000 },
  { name: "General", grade: "O-10", need: 5_000_000 },
];

export function rankFor(hero: number): { rank: Rank | null; next: Rank | null } {
  let i = -1;
  RANKS.forEach((r, n) => {
    if (hero >= r.need) i = n;
  });
  return { rank: RANKS[i] ?? null, next: RANKS[i + 1] ?? null };
}
