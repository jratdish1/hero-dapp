import { HERO_INCIDENT_MAINTENANCE, HERO_TRADING_PAUSED } from "../lib/incident-flags";

/** Routes App.tsx wraps in paused(). nav.test.ts fails if the two lists ever disagree. */
export const LOCKED_PATHS: ReadonlySet<string> = new Set([
  "/nft", "/bootcamp", "/stake", "/stake/base", "/bots", "/burn", "/nft-mint", "/spin", "/giveaways", "/holder-rewards",
  "/dao", "/dao/proposals", "/dao/proposals/create", "/dao/proposals/:id", "/dao/treasury", "/dao/delegates", "/dao-proposals",
]);

/** Routes App.tsx wraps in trading(). They have their own switch, HERO_TRADING_PAUSED. */
export const TRADING_PATHS: ReadonlySet<string> = new Set(["/swap", "/wallet", "/dca", "/limits"]);

export const isPaused = (path: string, locked = HERO_INCIDENT_MAINTENANCE, noTrading = HERO_TRADING_PAUSED): boolean =>
  (locked && LOCKED_PATHS.has(path)) || (noTrading && TRADING_PATHS.has(path));

/** Of the locked ones, what the web server also closes (nginx/herobase-incident.conf). While it's paused, nothing links to it. */
export const SERVER_PAUSED: ReadonlySet<string> = new Set(["/nft"]);
