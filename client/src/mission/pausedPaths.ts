/** Routes App.tsx wraps in paused(). nav.test.ts fails if the two lists ever disagree. */
export const PAUSED_PATHS: ReadonlySet<string> = new Set([
  "/swap", "/nft", "/wallet", "/dca", "/limits", "/bootcamp", "/stake", "/stake/base", "/bots", "/burn", "/nft-mint", "/spin", "/giveaways", "/holder-rewards",
  "/dao", "/dao/proposals", "/dao/proposals/create", "/dao/proposals/:id", "/dao/treasury", "/dao/delegates", "/dao-proposals",
]);

/** Of those, the two the web server also closes (nginx/herobase-incident.conf). While they're paused, nothing links to them. */
export const SERVER_PAUSED: ReadonlySet<string> = new Set(["/swap", "/nft"]);
