# Mission Control: HeroBase redesign prototype

A working design prototype for the herobase.io landing page and dApp. It is a reference for porting the look and the screens into `client/src`. It is **not** imported by the app, not copied by the Vite build, and not deployed.

## Run it

```bash
cd design/mission-control
python3 -m http.server 8123
# open http://localhost:8123
```

Screens are on the hash: `#overview`, `#swap`, `#stake`, `#portfolio`, `#dca`, `#limits`, `#approvals`. No hash shows the landing page.

## What is real and what is sample

| Thing | Status |
| --- | --- |
| Prices, 24-hour changes, 30-day history | Real snapshot from GeckoTerminal, taken 2026-12-27 05:20 UTC |
| Pool reserves, TVL, volume | Real snapshot from DexScreener, same time |
| HERO supply split | Real snapshot from PulseScan, 2026-12-27 05:07 UTC |
| Contract addresses | HERO and VETS token contracts and PulseX routers, from `shared/tokens.ts` |
| Swap output and price impact | Calculated with constant-product math on those reserves, 0.29% PulseX fee, 0.30% on Base |
| Wallet balances, positions, claimable rewards, activity | **Sample data**, labeled "Demo wallet" on every screen |
| Transactions | **Simulated.** No wallet library, no RPC, no signing code, no network calls |

## Security notes

- `trading` ships as `"paused"`. The notice also shows if scripts fail.
- The HERO Cards contracts are **not** listed as trusted. They appear shortened in a "Don't send anything to these" warning that matches the list in PR #135.
- Farm, zapper and staking contracts are left out until ownership is re-verified.
- The Approvals screen shows no sample approvals. A made-up warning would teach people to ignore real ones.

## Files

| File | What it does |
| --- | --- |
| `data.js` | Copy, links, contracts, tools and the `trading: "paused"` switch |
| `market.js` | Market snapshot. In production, feed the same shape from the price service |
| `site.js`, `site.css` | Landing page |
| `app.js`, `app.css` | Mission Control screens, swap math and the transaction flow |
| `coin.js` | 3D coin. Falls back to a still image without WebGL |
| `vendor/three-coin.js` | three.js 0.186.1, trimmed to the classes the coin uses |
| `art/` | Made from `client/public/hero-soldier.webp` and a frame of `hero-explainer-edited.mp4` |
| `fonts/` | Big Shoulders and Overpass, SIL Open Font License |

### Rebuild the vendor file

```bash
npm i --ignore-scripts three@0.186.1 esbuild@0.28.2
npx esbuild vendor/three-coin.entry.js --bundle --minify --format=esm --legal-comments=inline --outfile=vendor/three-coin.js
# sha256 2844545b3284b981ed82343fea6bfb444ad3bfb1b1aaf47852fefa0648166139
```

## Color rules

- Charcoal `#0a0a0c` to `#111318` for backgrounds, thin gold or light borders on panels.
- Gold `#e2b53c` for the brand and the one main action on each screen.
- Teal `#43c0b6` for anything you can select or adjust.
- Green and red for gains and losses, plus the price-impact gauge.

## Suggested port order

1. Color and type tokens in `client/src/index.css`
2. Top bar, side rail and phone tab bar in `AppLayout.tsx`
3. Overview, then Swap with the price-impact gauge
4. Stake, Portfolio, Repeat buys, Limits, Approvals
5. Landing page
