/** Routes App.tsx wraps in paused(). nav.test.ts fails if the two lists ever disagree. */
export const PAUSED_PATHS: ReadonlySet<string> = new Set([
  "/swap", "/wallet", "/dca", "/limits", "/bootcamp", "/stake", "/stake/base", "/bots", "/burn", "/nft-mint", "/spin", "/giveaways", "/holder-rewards",
  "/dao", "/dao/proposals", "/dao/proposals/create", "/dao/proposals/:id", "/dao/treasury", "/dao/delegates", "/dao-proposals",
]);
