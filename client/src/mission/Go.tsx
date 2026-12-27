/** Links inside the site. Pages that WordPress serves need a real page load, or the app would draw its own copy of them. */
import type { ComponentProps } from "react";
import { Link } from "wouter";

/** Exact paths the web server hands to WordPress. Keep in step with the server's list. */
export const SITE_PAGES: ReadonlySet<string> = new Set([
  "/", "/bootcamp", "/media", "/tokenomics", "/ecosystem", "/community", "/community-hub", "/dao", "/bots", "/start", "/explainer",
  "/directory", "/giveaways", "/holder-rewards", "/beta-disclaimer", "/disclaimer",
]);

export function Go({ href, ...rest }: ComponentProps<"a"> & { href: string }) {
  return SITE_PAGES.has(href) ? <a href={href} {...rest} /> : <Link href={href} {...rest} />;
}
