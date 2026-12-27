import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Regression guard (2026-12-22): an unbounded `rollup: ">=4.59.0"` override
// lets any lockfile regeneration resolve rollup 5.x, which vite 7 cannot use
// (vite build fails while unit tests still pass). Keep the major capped.
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const lock = readFileSync(new URL("../pnpm-lock.yaml", import.meta.url), "utf8");

describe("dependency guard: rollup major stays compatible with vite 7", () => {
  it("package.json rollup override is exactly capped below 5", () => {
    expect(pkg.pnpm?.overrides?.rollup).toBe(">=4.59.0 <5");
  });

  it("lockfile override section matches the capped spec", () => {
    expect(lock).toMatch(/^ {2}rollup: '>=4\.59\.0 <5'$/m);
  });

  it("lockfile resolves only rollup 4.x packages", () => {
    const versions = [...lock.matchAll(/^ {2}rollup@(\d+)\.\d+\.\d+:/gm)].map(m => Number(m[1]));
    expect(versions.length).toBeGreaterThan(0);
    for (const major of versions) expect(major).toBe(4);
  });
});
