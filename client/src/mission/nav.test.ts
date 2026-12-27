import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MAIN_NAV, NAV_GROUPS } from "./nav";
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
});
