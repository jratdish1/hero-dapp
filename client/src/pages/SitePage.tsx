/**
 * Stands in for the pages WordPress serves. Their text lives in one place, so the
 * app keeps no copy that can go stale. A visitor sees this only when the web
 * server can't reach WordPress and answers with the app instead.
 */
import { useEffect } from "react";
import { useLocation } from "wouter";
import { Go } from "@/mission/Go";
import { NAV_GROUPS } from "@/mission/nav";
import { Out } from "@/mission/ui";

const trim = (path: string) => path.replace(/\/+$/, "") || "/";

/** True when this path is what the browser asked the server for, not a move inside the app. */
export function askedServerFor(path: string, documentUrl: string | undefined): boolean {
  if (!documentUrl) return true;
  try {
    return trim(new URL(documentUrl).pathname) === trim(path);
  } catch {
    return true;
  }
}

export default function SitePage() {
  const [path] = useLocation();
  const loaded = askedServerFor(path, performance.getEntriesByType("navigation")[0]?.name);
  useEffect(() => {
    if (!loaded) window.location.replace(path);
  }, [loaded, path]);
  if (!loaded) return null;

  const label = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.path === trim(path))?.label ?? "This page";
  return (
    <div className="mcp">
      <section className="pane key empty">
        <h1>{label} isn’t loading right now</h1>
        <p>This page comes from our main site, which isn’t answering. Your wallet and your coins aren’t affected.</p>
        <p className="flex flex-wrap gap-2">
          <button type="button" className="act" onClick={() => window.location.reload()}>Try again</button>
          <Go href="/dashboard" className="act ghost">Open the dashboard</Go>
          <Out href="https://t.me/VetsInCrypto/1" className="act ghost">Ask on Telegram</Out>
        </p>
      </section>
    </div>
  );
}
