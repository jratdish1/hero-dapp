/** WalletConnect details that don't belong in a component: which network to settle on, and how to open a wallet app on this phone. */

/** The networks HERO is on, in the order the app prefers them. */
const HOME = [369, 8453] as const;

/**
 * Where to move a new WalletConnect session, or null to leave it alone.
 * `approved` is what the phone agreed to, such as "eip155:8453:0x…". Moving between approved
 * networks happens on this side only, so the phone isn't asked again. A network it
 * didn't approve would need another request, so this never picks one.
 */
export function networkAfterPairing(approved: readonly string[], current: number, wanted?: number): (typeof HOME)[number] | null {
  const has = new Set(approved.map((account) => Number(account.split(":")[1])));
  const best = [wanted, ...HOME].find((id): id is (typeof HOME)[number] => HOME.some((h) => h === id) && has.has(id!));
  return best === undefined || best === current ? null : best;
}

/** Each wallet's own "open me with this pairing link" address. */
const WALLET_APPS = [
  ["MetaMask", "https://metamask.app.link/wc"],
  ["Trust Wallet", "https://link.trustwallet.com/wc"],
  ["Rainbow", "https://rnbwapp.com/wc"],
] as const;

export function walletAppLinks(uri: string): { name: string; href: string }[] {
  if (!uri.startsWith("wc:")) return [];
  return [
    ...WALLET_APPS.map(([name, base]) => ({ name, href: `${base}?uri=${encodeURIComponent(uri)}` })),
    // Android offers every wallet that can open it. On iPhones it goes to one of them.
    { name: "Another wallet", href: uri },
  ];
}
