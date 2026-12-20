import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "AppLayout.tsx"), "utf8");

describe("AppLayout navigation (DAO advisory-only, #76)", () => {
  it("does not link the retired simulated-vote page", () => {
    expect(src).not.toContain('"/dao-proposals"');
  });
  it("does not advertise a binding 'Vote' entry", () => {
    expect(src).not.toMatch(/label:\s*"Vote"/);
  });
  it("still links the real proposals page", () => {
    expect(src).toContain('"/dao/proposals"');
  });
});
