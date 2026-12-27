import { Link, useLocation } from "wouter";
import { HERO_INCIDENT_MESSAGE } from "../lib/incident-flags";

/**
 * Rendered instead of any wallet-write feature (staking, spin, DAO, mint,
 * DCA/limits, approvals, wallet send/bridge, bots, burn, rewards, giveaways)
 * while HERO_INCIDENT_MAINTENANCE is on. Contains no wallet
 * write, sign, or approve action.
 */
export default function IncidentMaintenancePage({ feature }: { feature?: string }) {
  // data-route ties this render to the route it was mounted for, so the CI
  // incident gate can prove it is inspecting that route's own fresh render.
  const [location] = useLocation();
  return (
    <div
      data-testid="hero-incident-route-paused"
      data-route={location}
      className="mx-auto mt-6 grid max-w-3xl justify-items-start gap-4 rounded-md border border-[rgba(255,154,61,0.55)] bg-card p-7 md:p-12"
    >
      <h1 className="text-5xl font-extrabold leading-none md:text-6xl">
        {feature ? `${feature} is paused` : "Paused for maintenance"}
      </h1>
      <p className="max-w-prose text-lg">
        No wallet transactions, approvals, or signatures can be made here right now. Contract keys are being rotated after a security incident.
      </p>
      <p className="max-w-prose text-muted-foreground">{HERO_INCIDENT_MESSAGE}</p>
      <p className="flex flex-wrap gap-x-7 gap-y-1">
        <Link href="/approvals" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4">
          Check what your wallet has approved
        </Link>
        <Link href="/dashboard" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4">
          Go to the dashboard
        </Link>
      </p>
    </div>
  );
}
