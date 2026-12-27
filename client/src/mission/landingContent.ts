/** Everything you'll want to change on the landing page lives here. */
import { CHAINS, getVETSAddress } from "@/lib/config";
import type { Rank } from "./ranks";

export const TOKENS = {
  HERO: {
    say: "The main token. 100 million on PulseChain, plus its own contract on Base.",
    at: [
      ["PulseChain", CHAINS[369].heroCA],
      ["Base", CHAINS[8453].heroCA],
    ],
  },
  VETS: {
    say: "The community token. One million in total, on PulseChain only.",
    at: [["PulseChain", getVETSAddress()!]],
  },
} as const;
export type Side = keyof typeof TOKENS;

export interface SupplyPart {
  key: string;
  color: string;
  amount: number;
  label: string;
  say: string;
  rows: readonly (readonly [string, number, string])[];
}

/** PulseChain HERO balances, read from PulseScan. Pools matched on DexScreener and in shared/tokens.ts. Update the date with the numbers. */
export const SUPPLY_TOTAL = 100_000_000;
export const SUPPLY_TAKEN =
  "Read from PulseScan on December 26, 2026 at 9:07 PM Pacific (December 27, 05:07 UTC). Base HERO is a separate contract and isn’t counted here.";
export const SUPPLY: readonly SupplyPart[] = [
  {
    key: "pools", color: "#c9942b", amount: 48_674_160, label: "Liquidity pools",
    say: "Paired with other tokens in eight trading pools, so people can swap in and out of HERO.",
    rows: [
      ["HERO / WPLS", 14_884_339, "0x34948E125033a697332202964DE96Af85beCd78F"],
      ["HERO / PLSX", 10_879_946, "0xCC04c1c8bf3bfC686b9A64a8505f84934067366e"],
      ["HERO / pTGC", 5_525_889, "0x9D7fF12175408Fc40F1829d28401316c5D2D2D3F"],
      ["HERO / HEX", 4_443_794, "0xa1fC4DAE111D82Db1b5893B70251c2dA72530b0C"],
      ["HERO / VETS", 3_835_673, "0x3Bb750564dF56F9589aF250cb9d0C4BF9a1D0D53"],
      ["HERO / TruFarm", 3_446_470, "0x1F7FA931F4D1789c44f4a7Adc4564DE45ed96DF5"],
      ["HERO / KING2", 3_281_066, "0x9d714BFeA3Af4154fB37ccB1e1D3Ea191d6131b4"],
      ["HERO / PRVX", 2_376_981, "0xb5a3c2F23eCd8d88B84EF47e46bB7fd431f3d532"],
    ],
  },
  {
    key: "contracts", color: "#17716c", amount: 29_535_862, label: "Other contracts",
    say: "Held by 12 smart contracts with no public name on PulseScan yet. These are the three largest.",
    rows: [
      ["Unnamed contract", 10_431_493, "0x8F0489B8B80b088DaF4791BB8C69F40F463dE411"],
      ["Unnamed contract", 5_965_674, "0x85892116422fb9aD19179456308903Bc1A9CB615"],
      ["Unnamed contract", 4_569_620, "0x8F3548a914889447230Ee8500f41627c13885Ea4"],
    ],
  },
  {
    key: "wallets", color: "#a3a9b4", amount: 19_741_928, label: "Wallets",
    say: "In ordinary wallets. These are the three largest.",
    rows: [
      ["Wallet", 6_161_754, "0x735133d04b6a685A47FddD9a64Bd05e91BE05C92"],
      ["Wallet", 2_347_441, "0x5d997bb5c905eb3700Be6e1AF8fdb67Db9EC2bAC"],
      ["Wallet", 1_665_000, "0x19f8C31e930683Da72E095aE608C927E500056D2"],
    ],
  },
  {
    key: "burned", color: "#7d441a", amount: 2_048_050, label: "Burned",
    say: "Sent to an address nobody holds the key to. It can never come back.",
    rows: [["Burn address", 2_048_050, "0x000000000000000000000000000000000000dEaD"]],
  },
];

export interface Tool {
  name: string;
  path?: string;
  url?: string;
  /** Ribbon weave: g gold, t teal, s silver, z bronze, k black, then a width. */
  stripes: string;
  say: string;
}

export const TOOLS: readonly Tool[] = [
  { name: "Swap", path: "/swap", stripes: "g3 k1 g1 t1", say: "See what buying HERO really costs at any size, then finish on PulseX, Aerodrome or Uniswap." },
  { name: "Repeat buys", path: "/dca", stripes: "t4 k1 g1", say: "Buy a fixed amount on a schedule instead of guessing the right moment. Traders call it dollar-cost averaging, or DCA." },
  { name: "Limit orders", path: "/limits", stripes: "s2 k1 t2 g1", say: "Name your price and let SquirrelSwap’s keepers fill the order if the market gets there. PulseChain only for now." },
  { name: "Pool staking", path: "/stake", stripes: "z2 g1 k1 g2", say: "Put pool tokens to work at partner farms: Emit Farm, RhinoFi and TruFarms." },
  { name: "Stake HERO", path: "/stake/dai", stripes: "g4 z1 k1", say: "HERO in, DAI out. New stakes are paused during the security work, but anyone already staked can leave with no penalty." },
  { name: "HERO Cards", path: "/nft", stripes: "k3 g1 s1 k1", say: "Collectible cards of troops, first responders and historic warriors. Minting is paused while the contracts are replaced, so don’t mint, buy or send anything to the old ones." },
  { name: "Portfolio", path: "/portfolio", stripes: "s3 t2 s1", say: "Paste any wallet address to see its HERO, VETS and coins on both networks. No wallet connection needed." },
  { name: "Dashboard", path: "/dashboard", stripes: "g2 t2 s1", say: "Your holdings, HERO and VETS prices, and the pools behind them, on one screen." },
  { name: "Burn tracker", path: "/burn", stripes: "z4 k1 g1", say: "How much HERO has been destroyed, read straight from PulseChain." },
  { name: "Community votes", path: "/dao", stripes: "s2 g1 z1 g1", say: "Suggest and vote on ideas. Votes are advisory: they guide the team but don’t move money on their own." },
  { name: "AI assistant", path: "/ai", stripes: "k3 t1 s1", say: "Ask questions about HERO, farming and common scams. It can be wrong, so check before acting." },
  { name: "Approval check", path: "/approvals", stripes: "t1 s3 t1", say: "See which contracts can spend your tokens, then cut off the ones you don’t trust." },
];

export const STEPS: readonly (readonly [string, string, string])[] = [
  ["Get HERO", "Swap ETH, USDC or PLS for HERO from a wallet you control.", "fakes. Match the contract address on this page first."],
  ["Learn what a pool is", "A pool holds two tokens so other people can trade between them. Whoever fills it shares the trading fees.", "price gaps. If one token moves a lot, you can end up with less than if you’d just held."],
  ["Zap in", "Zap turns one token into a balanced pool position, so you don’t have to split it by hand.", "small pools. Big zaps move the price against you."],
  ["Farm it", "Stake your pool tokens to earn HERO or partner tokens on top of the fees.", "rates. They drop as more people join."],
  ["Stake what you earn", "Put rewards into single-token staking that pays out in DAI, a coin built to track the dollar.", "funding. Rewards only last as long as the contract is topped up."],
];

export const CONTRACTS = [
  ["HERO", "PulseChain", TOKENS.HERO.at[0][1]],
  ["HERO", "Base", TOKENS.HERO.at[1][1]],
  ["VETS", "PulseChain", TOKENS.VETS.at[0][1]],
] as const;

export const FOOTER: Record<string, readonly (readonly [string, string])[]> = {
  Trade: [["Swap", "/swap"], ["Repeat buys", "/dca"], ["Limit orders", "/limits"], ["Pool staking", "/stake"], ["Stake HERO", "/stake/dai"], ["HERO Cards", "/nft"]],
  Track: [["Dashboard", "/dashboard"], ["Portfolio", "/portfolio"], ["Approvals", "/approvals"], ["Burn tracker", "/burn"], ["DEX analytics", "/dex-analytics"], ["Midgard explorer", "https://midgard.wtf/"]],
  Learn: [["Start here", "/start"], ["Boot Camp", "/bootcamp"], ["Tokenomics", "/tokenomics"], ["Whitepaper", "https://docs.vicfoundation.com/"], ["AI assistant", "/ai"], ["Media", "/media"]],
  Community: [["Votes", "/dao"], ["Directory", "/directory"], ["Ecosystem", "/ecosystem"], ["News", "/community"], ["VIC Foundation", "https://vicfoundation.com/"], ["RegenValor", "https://regenvalor.com/"]],
  Follow: [["X", "https://x.com/hero501c3"], ["Telegram", "https://t.me/VetsInCrypto/1"], ["YouTube", "https://www.youtube.com/@LIFEWAVEPATCH1"], ["Facebook", "https://www.facebook.com/profile.php?id=61574659498767"], ["Instagram", "https://www.instagram.com/vicfoundation"], ["TikTok", "https://www.tiktok.com/@vicfoundation"]],
};

/** Rank artwork, drawn as paths in a 100 x 100 box. Private wears no chevrons, so it has none. */
const chev = (y: number) => `M50 ${y}L90 ${y + 25}V${y + 37}L50 ${y + 12}L10 ${y + 37}V${y + 25}Z`;
const star = (x: number, y: number, r: number) =>
  `M${Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 ? r * 0.4 : r;
    return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`;
  }).join("L")}Z`;
const RIFLE = "M-36 -2H14L20 -4H36V5L22 3L14 2H4L2 7H-2L-3 2H-36Z";
const WING = "M46 46C36 34 24 28 4 26C6 32 9 35 13 37C10 37 9 37 7 37C10 43 14 46 19 47C17 48 16 48 14 48C18 54 24 57 31 57C30 58 28 59 27 59C32 64 40 65 47 62Z";
const FLIP = "matrix(-1 0 0 1 100 0)";
const RIFLES = [
  { d: RIFLE, t: "translate(50 82) rotate(-24)" },
  { d: RIFLE, t: `${FLIP} translate(50 82) rotate(-24)` },
];
export const BADGES: Record<Rank["name"], readonly { d: string; t?: string }[]> = {
  Private: [],
  Corporal: [{ d: chev(12) }, { d: chev(32) }, ...RIFLES],
  Sergeant: [{ d: chev(-2) }, { d: chev(16) }, { d: chev(34) }, ...RIFLES],
  Lieutenant: [{ d: "M38 10H62V90H38Z" }],
  Colonel: [
    { d: WING }, { d: WING, t: FLIP },
    { d: "M50 22C44 22 41 26 42 31L36 32L43 36L44 60L50 72L56 60L57 34C58 26 55 22 50 22Z" },
    { d: "M44 68L36 84H64L56 68L50 78Z" },
  ],
  General: [{ d: star(13, 50, 12) }, { d: star(38, 50, 12) }, { d: star(62, 50, 12) }, { d: star(87, 50, 12) }],
};

const FULL: Record<string, string> = { g: "#c9942b", t: "#17716c", s: "#a3a9b4", z: "#7d441a", k: "#24272f" };

/** "g3 w1 k2" becomes a mirrored ribbon, the way real ribbons are woven. */
export function weave(stripes: string): string {
  const half = stripes.split(" ").map((x) => [FULL[x[0]], Number(x.slice(1))] as const);
  const all = [...half, ...half.slice(0, -1).reverse()];
  const sum = all.reduce((t, x) => t + x[1], 0);
  let at = 0;
  return `linear-gradient(90deg,${all
    .map(([c, w]) => {
      const a = at;
      at += w;
      return `${c} ${(a / sum) * 100}% ${(at / sum) * 100}%`;
    })
    .join(",")})`;
}
