import { execFileSync } from "node:child_process";

import { describe, expect, it } from "vitest";

import {
  DAO_ROLLBACK_CONTRACT_VERSION,
  assessDaoRollbackCompatibility,
  canonicalizeCheckClause,
  targetDaoBoundaryVersion,
  targetSupportsDaoBoundary,
} from "./check-dao-rollback-compatibility.mjs";

describe("DAO rollback compatibility guard", () => {
  it("recognizes the checked-out complete boundary contract", () => {
    const head = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    expect(DAO_ROLLBACK_CONTRACT_VERSION).toBe(2);
    expect(targetDaoBoundaryVersion(head)).toBe(2);
    expect(targetSupportsDaoBoundary(head)).toBe(true);
  });

  it("does not treat legacy marker-only targets as boundary compatible", () => {
    expect(assessDaoRollbackCompatibility({
      targetBoundaryVersion: 1,
      boundaryInstalled: true,
      boundaryIntegrityValid: true,
    })).toEqual({ allowed: false, reason: "target-lacks-current-boundary-contract" });
  });

  it("fails closed when exact or enforced database invariants drift", () => {
    expect(assessDaoRollbackCompatibility({
      targetBoundaryVersion: 2,
      boundaryInstalled: true,
      boundaryIntegrityValid: false,
    })).toEqual({ allowed: false, reason: "current-boundary-invariants-failed" });
  });

  it("allows a target only when target and installed database preserve v2", () => {
    expect(assessDaoRollbackCompatibility({
      targetBoundaryVersion: 2,
      boundaryInstalled: true,
      boundaryIntegrityValid: true,
    })).toEqual({ allowed: true, reason: "target-and-database-preserve-boundary-v2" });
  });

  it("allows a pre-boundary database without trusting target markers", () => {
    expect(assessDaoRollbackCompatibility({
      targetBoundaryVersion: 0,
      boundaryInstalled: false,
      boundaryIntegrityValid: true,
    })).toEqual({ allowed: true, reason: "boundary-not-installed" });
  });

  it("canonicalizes exact checks while rejecting weakened OR clauses", () => {
    const expected = canonicalizeCheckClause(
      "binding_enabled = FALSE AND governance_mode = 'advisory' AND snapshot_version = 1",
    );
    expect(canonicalizeCheckClause(
      "snapshot_version = 1 AND governance_mode = 'advisory' AND binding_enabled = 0",
    )).toBe(expected);
    expect(canonicalizeCheckClause(
      "binding_enabled = 0 OR governance_mode = 'advisory' OR snapshot_version = 1",
    )).not.toBe(expected);
  });
});
