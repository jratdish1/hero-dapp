/* Everything you will want to change lives in this file. */
window.HERO = {
  /* "paused" shows the notice and locks every tool that needs a wallet signature.
     Change to "live" only when the incident is closed. */
  trading: "paused",

  notice: {
    line: "Trading is paused while a security incident is handled.",
    steps: [
      ["Don’t sign anything new with HERO contracts until this notice comes down."],
      ["Don’t send funds, tokens or NFTs to the old HERO Cards contracts. Minting is paused while they’re replaced.", "See which ones", "#verify"],
      ["Look over what your wallet has already approved, and revoke anything you don’t recognize.", "Open Revoke.cash", "https://revoke.cash/"],
      ["Get updates only from the official channel. Nobody from HERO needs your seed phrase.", "Open Telegram", "https://t.me/VetsInCrypto/1"]
    ]
  },

  tokens: {
    HERO: { name: "HERO", say: "The main token. 100 million on PulseChain, plus its own contract on Base.", at: [
      ["PulseChain", "0x35a51Dfc82032682E4Bda8AAcA87B9Bc386C3D27"],
      ["Base", "0x00Fa69ED03d3337085A6A87B691E8a02d04Eb5f8"]] },
    VETS: { name: "VETS", say: "The community token. One million in total, on PulseChain only.", at: [
      ["PulseChain", "0x4013abBf94A745EfA7cc848989Ee83424A770060"]] }
  },

  /* PulseChain HERO balances from PulseScan. Pools matched on DexScreener and in the hero-dapp repo. */
  supply: {
    taken: "Read from PulseScan on December 26, 2026 at 9:07 PM Pacific (December 27, 05:07 UTC). Base HERO is a separate contract and isn’t counted here.",
    total: 100000000,
    parts: [
      { key: "pools", color: "#c9942b", amount: 48674160, label: "Liquidity pools",
        say: "Paired with other tokens in eight trading pools, so people can swap in and out of HERO.",
        rows: [["HERO / WPLS", 14884339, "0x34948E125033a697332202964DE96Af85beCd78F"], ["HERO / PLSX", 10879946, "0xCC04c1c8bf3bfC686b9A64a8505f84934067366e"], ["HERO / pTGC", 5525889, "0x9D7fF12175408Fc40F1829d28401316c5D2D2D3F"], ["HERO / HEX", 4443794, "0xa1fC4DAE111D82Db1b5893B70251c2dA72530b0C"], ["HERO / VETS", 3835673, "0x3Bb750564dF56F9589aF250cb9d0C4BF9a1D0D53"], ["HERO / TruFarm", 3446470, "0x1F7FA931F4D1789c44f4a7Adc4564DE45ed96DF5"], ["HERO / KING2", 3281066, "0x9d714BFeA3Af4154fB37ccB1e1D3Ea191d6131b4"], ["HERO / PRVX", 2376981, "0xb5a3c2F23eCd8d88B84EF47e46bB7fd431f3d532"]] },
      { key: "contracts", color: "#17716c", amount: 29535862, label: "Other contracts",
        say: "Held by 12 smart contracts with no public name on PulseScan yet. These are the three largest.",
        rows: [["Unnamed contract", 10431493, "0x8F0489B8B80b088DaF4791BB8C69F40F463dE411"], ["Unnamed contract", 5965674, "0x85892116422fb9aD19179456308903Bc1A9CB615"], ["Unnamed contract", 4569620, "0x8F3548a914889447230Ee8500f41627c13885Ea4"]] },
      { key: "wallets", color: "#a3a9b4", amount: 19741928, label: "Wallets",
        say: "In ordinary wallets. These are the three largest.",
        rows: [["Wallet", 6161754, "0x735133d04b6a685A47FddD9a64Bd05e91BE05C92"], ["Wallet", 2347441, "0x5d997bb5c905eb3700Be6e1AF8fdb67Db9EC2bAC"], ["Wallet", 1665000, "0x19f8C31e930683Da72E095aE608C927E500056D2"]] },
      { key: "burned", color: "#7d441a", amount: 2048050, label: "Burned",
        say: "Sent to an address nobody holds the key to. It can never come back.",
        rows: [["Burn address", 2048050, "0x000000000000000000000000000000000000dEaD"]] }
    ]
  },

  /* sign: true means the tool asks your wallet to sign, so it locks while trading is paused. */
  tools: [
    { name: "Swap", sign: true, path: "/swap", app: "swap", stripes: "g3 k1 g1 t1", say: "Trade HERO, VETS and other tokens. Routes come from Switch and SquirrelSwap on PulseChain, with a Base swap on the same screen." },
    { name: "Repeat buys", sign: true, path: "/dca", app: "dca", stripes: "t4 k1 g1", say: "Buy a fixed amount on a schedule instead of guessing the right moment. Traders call it dollar-cost averaging, or DCA." },
    { name: "Limit orders", sign: true, path: "/limits", app: "limits", stripes: "s2 k1 t2 g1", say: "Name your price and let SquirrelSwap’s keepers fill the order if the market gets there. PulseChain only for now." },
    { name: "Farm", sign: true, path: "/bootcamp", app: "stake", stripes: "z2 g1 k1 g2", say: "Put pool tokens to work in HERO’s own pools and at partner farms: Emit Farm, RhinoFi and TruFarms." },
    { name: "Stake", sign: true, path: "/stake", app: "stake", stripes: "g4 z1 k1", say: "Deposit tokens and collect rewards while they’re staked. Rewards change and depend on what’s been funded." },
    { name: "HERO Cards", sign: true, path: "/nft", stripes: "k3 g1 s1 k1", say: "Collectible cards of troops, first responders and historic warriors. Minting is paused while the contracts are replaced, so don’t mint, buy or send anything to the old ones." },
    { name: "Portfolio", path: "/portfolio", app: "portfolio", stripes: "s3 t2 s1", say: "Paste any wallet address to see its tokens, pool positions and HEX stakes. No wallet connection needed." },
    { name: "Dashboard", path: "/dashboard", app: "overview", stripes: "g2 t2 s1", say: "HERO and VETS prices, 24-hour volume and the community treasury, side by side for both chains." },
    { name: "Burn tracker", path: "/burn", stripes: "z4 k1 g1", say: "How much HERO has been destroyed, read straight from PulseChain." },
    { name: "Community votes", path: "/dao", stripes: "s2 g1 z1 g1", say: "Suggest and vote on ideas. Votes are advisory: they guide the team but don’t move money on their own." },
    { name: "AI assistant", path: "/ai", stripes: "k3 t1 s1", say: "Ask questions about HERO, farming and common scams. Runs on Grok. It can be wrong, so check before acting." },
    { name: "Approval check", url: "https://revoke.cash/", app: "approvals", stripes: "t1 s3 t1", say: "See which contracts can spend your tokens and cut off the ones you don’t trust. Opens Revoke.cash, an independent tool." }
  ],

  ranks: [
    ["Private", "E-1", 1000], ["Corporal", "E-4", 10000], ["Sergeant", "E-5", 50000],
    ["Lieutenant", "O-2", 250000], ["Colonel", "O-6", 1000000], ["General", "O-10", 5000000]
  ],

  steps: [
    ["Get HERO", "Swap ETH, USDC or PLS for HERO from a wallet you control.", "Fakes. Match the contract address on this page first."],
    ["Learn what a pool is", "A pool holds two tokens so other people can trade between them. Whoever fills it shares the trading fees.", "Price gaps. If one token moves a lot, you can end up with less than if you’d just held."],
    ["Zap in", "Zap turns one token into a balanced pool position, so you don’t have to split it by hand.", "Small pools. Big zaps move the price against you."],
    ["Farm it", "Stake your pool tokens to earn HERO or partner tokens on top of the fees.", "Rates. They drop as more people join."],
    ["Stake what you earn", "Put rewards into single-token staking that pays out in DAI, a coin built to track the dollar.", "Funding. Rewards only last as long as the contract is topped up."]
  ],

  /* Compromised. Shortened on purpose so nobody can paste them into a wallet. Same list and wording as the front-end containment in hero-dapp PR #135. */
  avoid: [
    ["Old HERO Cards contract", "Base", "0x5Fad…97bE"],
    ["Old HERO Cards contract", "PulseChain", "0xCe60…7B36"]
  ],

  /* Token contracts only. Add farm, staking and Cards contracts back after ownership is re-verified. */
  contracts: [
    ["HERO", "PulseChain", "0x35a51Dfc82032682E4Bda8AAcA87B9Bc386C3D27"],
    ["HERO", "Base", "0x00Fa69ED03d3337085A6A87B691E8a02d04Eb5f8"],
    ["VETS", "PulseChain", "0x4013abBf94A745EfA7cc848989Ee83424A770060"]
  ],

  footer: {
    "Trade": [["Swap", "/swap"], ["Repeat buys", "/dca"], ["Limit orders", "/limits"], ["Farm", "/bootcamp"], ["Stake", "/stake"], ["HERO Cards", "/nft"]],
    "Track": [["Portfolio", "/portfolio"], ["Dashboard", "/dashboard"], ["Burn tracker", "/burn"], ["Midgard explorer", "https://midgard.wtf/"], ["ABLE Bots", "/bots"]],
    "Learn": [["Start here", "/start"], ["Tokenomics", "/tokenomics"], ["Whitepaper", "https://docs.vicfoundation.com/"], ["AI assistant", "/ai"], ["Media", "/media"]],
    "Community": [["Votes", "/dao"], ["Directory", "/directory"], ["Ecosystem", "/ecosystem"], ["News", "/community"], ["VIC Foundation", "https://vicfoundation.com/"], ["RegenValor", "https://regenvalor.com/"]],
    "Follow": [["X", "https://x.com/hero501c3"], ["Telegram", "https://t.me/VetsInCrypto/1"], ["YouTube", "https://www.youtube.com/@LIFEWAVEPATCH1"], ["Facebook", "https://www.facebook.com/profile.php?id=61574659498767"], ["Instagram", "https://www.instagram.com/vicfoundation"], ["TikTok", "https://www.tiktok.com/@vicfoundation"]]
  }
};
