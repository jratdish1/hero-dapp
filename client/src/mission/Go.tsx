/** Links inside the site. Pages that WordPress serves need a real page load, or the app would draw its own copy of them. */
import type { ComponentProps } from "react";
import { Link } from "wouter";
import { HERO_INCIDENT_MAINTENANCE } from "@/lib/incident-flags";
import { SERVER_PAUSED } from "./pausedPaths";

/** Exact paths the web server hands to WordPress. Keep in step with the server's list. */
export const SITE_PAGES: ReadonlySet<string> = new Set([
  "/", "/bootcamp", "/media", "/tokenomics", "/ecosystem", "/community", "/community-hub", "/dao", "/bots", "/start", "/explainer",
  "/directory", "/giveaways", "/holder-rewards", "/beta-disclaimer", "/disclaimer",
]);

/** `paused` can be set in tests only. */
export function Go({ href, paused = HERO_INCIDENT_MAINTENANCE, ...rest }: ComponentProps<"a"> & { href: string; paused?: boolean }) {
  // The web server answers these with its own "paused" page, so there's nowhere to send anyone yet.
  if (paused && SERVER_PAUSED.has(href)) return <span className={rest.className} aria-disabled="true">{rest.children}</span>;
  return SITE_PAGES.has(href) ? <a href={href} {...rest} /> : <Link href={href} {...rest} />;
}
