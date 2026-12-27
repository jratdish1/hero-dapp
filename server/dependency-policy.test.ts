import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = resolve(import.meta.dirname, "..");
const pkg = JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf8"));
const policy = readFileSync(resolve(ROOT, "scripts/ensure-deps.mjs"), "utf8");
const lock = readFileSync(resolve(ROOT, "pnpm-lock.yaml"), "utf8");

function policyPin(name: string): string | undefined {
  const escaped = name.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  const m = policy.match(new RegExp(`\\['${escaped}', '([^']+)'\\]`));
  return m?.[1];
}

function lockVersions(name: string): string[] {
  const escaped = name.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  const re = new RegExp(`^  ${escaped}@(\\d+\\.\\d+\\.\\d+):$`, "gm");
  return [...new Set([...lock.matchAll(re)].map((m) => m[1]))];
}

function cmp(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

describe("dependency policy stays in sync", () => {
  it("ensure-deps axios pin equals package.json dependency and override", () => {
    const pin = policyPin("axios");
    expect(pin).toBeDefined();
    expect(pkg.dependencies.axios).toBe(pin);
    expect(pkg.pnpm.overrides.axios).toBe(pin);
  });

  it("CI workflow axios checks use the same pin (regression: #161 bump left ci.yml on the old pin)", () => {
    const pin = policyPin("axios");
    const ci = readFileSync(resolve(ROOT, ".github/workflows/ci.yml"), "utf8");
    const resolved = [...ci.matchAll(/axios\/package\.json'\)\.version;if\(v!=='([^']+)'\)/g)].map((m) => m[1]);
    const locked = [...ci.matchAll(/grep -q "axios@([^"]+)" pnpm-lock\.yaml/g)].map((m) => m[1]);
    expect(resolved.length).toBeGreaterThan(0);
    expect(locked.length).toBeGreaterThan(0);
    for (const v of [...resolved, ...locked]) expect(v).toBe(pin);
    expect(lockVersions("axios")).toEqual([pin]);
  });

  it("axios is patched for GHSA-6746-99mh-37fc (>= 1.21.0)", () => {
    const versions = lockVersions("axios");
    expect(versions.length).toBeGreaterThan(0);
    for (const v of versions) expect(cmp(v, "1.21.0")).toBeGreaterThanOrEqual(0);
  });

  it("es-toolkit is patched for GHSA-mc5p-3gj7-h877 (>= 1.53.1)", () => {
    const versions = lockVersions("es-toolkit");
    expect(versions.length).toBeGreaterThan(0);
    for (const v of versions) expect(cmp(v, "1.53.1")).toBeGreaterThanOrEqual(0);
  });
});
