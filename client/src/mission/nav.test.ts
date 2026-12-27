import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MAIN_NAV, NAV_GROUPS } from "./nav";
import { SITE_PAGES } from "./Go";
import { PAUSED_PATHS } from "./pausedPaths";

const app = readFileSync(resolve(import.meta.dirname, "../App.tsx"), "utf8");
const all = [...MAIN_NAV, ...NAV_GROUPS.flatMap((g) => g.items)];

describe("Mission Control navigation", () => {
  it("marks exactly the routes App.tsx pauses", () => {
    const paused = [...app.matchAll(/<Route path="([^"]+)" component=\{withLayout\(paused\(/g)].map((m) => m[1]);
    expect(paused.length).toBeGreaterThan(0);
    expect([...PAUSED_PATHS].sort()).toEqual(paused.sort());
  });

  it("links only to routes that exist, and never lists one twice", () => {
    for (const { path } of all) expect(app, path).toContain(`<Route path="${path}" component=`);
    expect(new Set(all.map((i) => i.path)).size).toBe(all.length);
  });

  it("leaves no page of the app without a link", () => {
    const routed = [...app.matchAll(/<Route path="([^"]+)" component=\{withLayout\(/g)].map((m) => m[1]);
    // Reached from inside another page: Base staking from Stake, proposal pages from Proposals, Subdomains from the footer.
    const inner = ["/stake/base", "/dao/proposals/create", "/dao/proposals/:id", "/ecosystem"];
    expect(routed.filter((r) => !all.some((i) => i.path === r) && !inner.includes(r))).toEqual([]);
  });

  it("has a route for every page WordPress serves, for when it is down", () => {
    for (const path of SITE_PAGES) expect(app, path).toContain(`<Route path="${path}" component=`);
  });

  it("never links to a WordPress page with a link that skips the page load", () => {
    const pages = ["pages/Dashboard.tsx", "pages/Portfolio.tsx", "pages/Stake.tsx", "pages/BuyAndBurn.tsx", "pages/NftCollection.tsx", "components/AppLayout.tsx", "components/IncidentMaintenancePage.tsx"];
    for (const p of pages) {
      const src = readFileSync(resolve(import.meta.dirname, "..", p), "utf8");
      for (const [, path] of src.matchAll(/<Link[^>]*href="([^"]+)"/g)) expect(SITE_PAGES.has(path), `${p} ${path}`).toBe(false);
    }
  });
});
