import { describe, expect, it, vi } from "vitest";
import {
  HERO_INCIDENT_HEADLINE,
  HERO_INCIDENT_MAINTENANCE,
  HERO_INCIDENT_MESSAGE,
  HERO_INCIDENT_WRITE_BLOCKED_ERROR,
  HERO_TRADING_PAUSED,
  assertApprovalWriteAllowed,
  assertStakingActionAllowed,
  assertWalletWritesAllowed,
  isRevokeWrite,
} from "./incident-flags";

describe("HERO incident maintenance flags", () => {
  it("defaults to maintenance ON", () => {
    expect(HERO_INCIDENT_MAINTENANCE).toBe(true);
    expect(() => assertWalletWritesAllowed()).toThrow(HERO_INCIDENT_WRITE_BLOCKED_ERROR);
  });

  it("opens trading by default without opening any HERO contract", () => {
    expect(HERO_TRADING_PAUSED).toBe(false);
    expect(HERO_INCIDENT_HEADLINE).toMatch(/^Swapping is open\. Minting, new stakes and voting are still paused\./);
    expect(HERO_INCIDENT_MESSAGE).not.toMatch(/swaps, minting/);
    for (const text of [HERO_INCIDENT_HEADLINE, HERO_INCIDENT_MESSAGE]) expect(text).toMatch(/don’t send funds|do not send funds/i);
  });

  it("closes trading, and says so, for any switch value except \"false\"", async () => {
    for (const value of ["true", "1", "yes", ""]) {
      vi.resetModules();
      vi.stubEnv("VITE_HERO_TRADING_PAUSED", value);
      const flags = await import("./incident-flags");
      expect(flags.HERO_TRADING_PAUSED, value).toBe(true);
      expect(flags.HERO_INCIDENT_HEADLINE).toMatch(/^Trading is paused/);
    }
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("classifies only allowance removals as revokes", () => {
    expect(isRevokeWrite({ kind: "approve", amount: 0n })).toBe(true);
    expect(isRevokeWrite({ kind: "setApprovalForAll", approved: false })).toBe(true);
    expect(isRevokeWrite({ kind: "approve", amount: 1n })).toBe(false);
    expect(isRevokeWrite({ kind: "approve", amount: 2n ** 256n - 1n })).toBe(false);
    expect(isRevokeWrite({ kind: "setApprovalForAll", approved: true })).toBe(false);
  });

  it("allows revoke and blocks any non-zero approve while maintenance is on", () => {
    expect(() => assertApprovalWriteAllowed({ kind: "approve", amount: 0n })).not.toThrow();
    expect(() => assertApprovalWriteAllowed({ kind: "setApprovalForAll", approved: false })).not.toThrow();
    expect(() => assertApprovalWriteAllowed({ kind: "approve", amount: 1n })).toThrow(HERO_INCIDENT_WRITE_BLOCKED_ERROR);
    expect(() => assertApprovalWriteAllowed({ kind: "setApprovalForAll", approved: true })).toThrow(HERO_INCIDENT_WRITE_BLOCKED_ERROR);
  });

  it("does not block approvals once maintenance is explicitly off", () => {
    expect(() => assertApprovalWriteAllowed({ kind: "approve", amount: 1n }, false)).not.toThrow();
  });

  it("keeps staking exits open and blocks new approve/stake while maintenance is on", () => {
    for (const exit of ["unstake", "claim", "emergency"] as const) {
      expect(() => assertStakingActionAllowed(exit)).not.toThrow();
    }
    for (const entry of ["approve", "stake"] as const) {
      expect(() => assertStakingActionAllowed(entry)).toThrow(HERO_INCIDENT_WRITE_BLOCKED_ERROR);
    }
    expect(() => assertStakingActionAllowed("stake", false)).not.toThrow();
  });
});
