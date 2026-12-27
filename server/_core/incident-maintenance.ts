import { TRPCError } from "@trpc/server";

/**
 * HERO incident 2026-10-07 (HERO signer compromise), IR P2 thread LInS.
 *
 * Server-side mirror of client/src/lib/incident-flags.ts. While maintenance is
 * on, the tRPC mutations below are rejected for every caller, so a stale
 * pre-maintenance tab or a direct /api/trpc request cannot keep changing DAO,
 * spin or giveaway state while the UI says those features are paused. These
 * mutations are session-authenticated and do not need a fresh wallet
 * signature per call, which is why the client-side pause alone is not enough.
 *
 * Default is ON. Set HERO_INCIDENT_MAINTENANCE="false" in the server env only
 * after the owner confirms key rotation on-chain. Read at call time.
 */
export const INCIDENT_PAUSED_MUTATIONS: ReadonlySet<string> = new Set([
  "dao.wallet.bindForVoting",
  "dao.proposals.create",
  "dao.proposals.updateStatus",
  "dao.votes.cast",
  "dao.delegates.register",
  "dao.delegates.update",
  "dao.delegations.create",
  "dao.delegations.revoke",
  "dao.treasury.record",
  "spin.execute",
  "spin.claim",
  "raffle.enter",
  "raffle.draw",
  "dca.create",
  "limitOrder.create",
  "swap.record",
]);

/**
 * Mutations that stay available during maintenance: they do not touch DAO,
 * spin, giveaway or trading intent state, or they only reduce exposure
 * (cancel / status updates of existing DCA and limit intents; dca.updateStatus
 * additionally refuses "active", see assertIncidentDcaStatusAllowed). Every tRPC
 * mutation must be in exactly one of the two sets; a test enforces it so a new
 * route cannot slip through unclassified.
 */
export const INCIDENT_ALLOWED_MUTATIONS: ReadonlySet<string> = new Set([
  "ai.chat",
  "auth.logout",
  "blog.create",
  "blog.generateFromMvs",
  "blog.update",
  "dca.updateStatus",
  "influencer.addManual",
  "influencer.refresh",
  "influencer.toggleHidden",
  "influencer.toggleHighlight",
  "influencer.togglePin",
  "influencer.updateCategory",
  "limitOrder.cancel",
  "media.delete",
  "media.shareNft",
  "media.upload",
  "mvs.save",
  "system.notifyOwner",
  "watchlist.add",
  "watchlist.remove",
]);

export const INCIDENT_SERVER_PAUSED_ERROR =
  "Paused for maintenance (HERO incident): DAO, Spin the Wheel, giveaway and new swap/DCA/limit-order writes are disabled while contract keys are rotated.";

export function isServerIncidentMaintenanceOn(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return (env.HERO_INCIDENT_MAINTENANCE ?? "true") !== "false";
}

export function isIncidentPausedMutation(path: string, type: string): boolean {
  return type === "mutation" && INCIDENT_PAUSED_MUTATIONS.has(path);
}

/**
 * Server mirror of the client's VITE_HERO_V3_CONTRACTS_LIVE "Coming soon" gate.
 * DAO and swap stay closed until the v3 contracts are deployed and verified, even
 * after maintenance is turned off, so a direct /api/trpc call cannot create
 * proposals, votes or swap records while the UI says the feature does not exist.
 * Default OFF: only an exact "true" in HERO_V3_CONTRACTS_LIVE opens them.
 */
export const V3_GATED_MUTATIONS: ReadonlySet<string> = new Set([
  "dao.wallet.bindForVoting",
  "dao.proposals.create",
  "dao.proposals.updateStatus",
  "dao.votes.cast",
  "dao.delegates.register",
  "dao.delegates.update",
  "dao.delegations.create",
  "dao.delegations.revoke",
  "dao.treasury.record",
  "swap.record",
]);

export const V3_NOT_LIVE_ERROR =
  "Coming soon: DAO and swap writes open after the HERO v3 contracts are deployed and verified.";

export function isServerV3ContractsLive(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return env.HERO_V3_CONTRACTS_LIVE === "true";
}

/**
 * Throws a PRECONDITION_FAILED TRPCError for a paused mutation while maintenance is
 * on, and for a v3-gated mutation until HERO_V3_CONTRACTS_LIVE is exactly "true".
 */
export function assertIncidentMutationAllowed(
  path: string,
  type: string,
  env: Record<string, string | undefined> = process.env,
): void {
  if (isServerIncidentMaintenanceOn(env) && isIncidentPausedMutation(path, type)) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: INCIDENT_SERVER_PAUSED_ERROR });
  }
  if (type === "mutation" && V3_GATED_MUTATIONS.has(path) && !isServerV3ContractsLive(env)) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: V3_NOT_LIVE_ERROR });
  }
}

/**
 * dca.updateStatus stays open so users can pause, complete or cancel an order,
 * but setting an order back to "active" re-arms a trading intent, which is the
 * same as creating one. Throws for that case while maintenance is on.
 */
export function assertIncidentDcaStatusAllowed(
  status: string,
  env: Record<string, string | undefined> = process.env,
): void {
  if (isServerIncidentMaintenanceOn(env) && status === "active") {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: INCIDENT_SERVER_PAUSED_ERROR });
  }
}
