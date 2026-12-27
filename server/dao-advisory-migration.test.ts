import { describe, expect, it } from "vitest";

import {
  DAO_ROLLBACK_CONTRACT_VERSION,
  canonicalizeCheckClause,
  classifyDaoMigrationShape,
  isAdvisoryPolicyStatusAllowed,
  isConstraintEnforced,
  isFinalizedAdvisoryOutcomeValid,
  isWalletUniqueIndexShapeValid,
  normalizeCheckClause,
} from "./dao-advisory-migration";

describe("DAO advisory migration policy", () => {
  it("publishes the current rollback contract version", () => {
    expect(DAO_ROLLBACK_CONTRACT_VERSION).toBe(2);
  });

  it("installs only from a completely absent schema", () => {
    expect(classifyDaoMigrationShape(0, 0)).toBe("install");
  });

  it("verifies only a complete prior schema", () => {
    expect(classifyDaoMigrationShape(1, 3)).toBe("verify");
  });

  it.each([
    [1, 0],
    [0, 3],
    [1, 1],
    [1, 2],
    [2, 3],
  ])("fails closed on partial or duplicate shape tables=%s columns=%s", (tables, columns) => {
    expect(() => classifyDaoMigrationShape(tables, columns)).toThrow(/FAIL-CLOSED/);
  });

  it("normalizes MySQL check-clause formatting and charset introducers", () => {
    expect(normalizeCheckClause("((`binding_enabled` = false) AND (`governance_mode` = _utf8mb4'advisory'))"))
      .toBe("binding_enabled=0andgovernance_mode='advisory'");
  });

  it("reads the escaped quotes MySQL 8 reports without accepting a changed value", () => {
    const expected = canonicalizeCheckClause("binding_enabled = FALSE AND governance_mode = 'advisory' AND snapshot_version = 1");
    const reported = (mode: string) =>
      "((`binding_enabled` = false) and (`governance_mode` = _utf8mb4\\'" + mode + "\\') and (`snapshot_version` = 1))";
    expect(canonicalizeCheckClause(reported("advisory"))).toBe(expected);
    expect(canonicalizeCheckClause(reported("binding"))).not.toBe(expected);
  });

  it("canonicalizes only the exact expected conjunction", () => {
    const expected = canonicalizeCheckClause(
      "binding_enabled = FALSE AND governance_mode = 'advisory' AND snapshot_version = 1",
    );
    expect(canonicalizeCheckClause(
      "snapshot_version = 1 AND binding_enabled = 0 AND governance_mode = 'advisory'",
    )).toBe(expected);
    expect(canonicalizeCheckClause(
      "binding_enabled = 0 OR governance_mode = 'advisory' OR snapshot_version = 1",
    )).not.toBe(expected);
    expect(canonicalizeCheckClause(
      "binding_enabled = 0 AND governance_mode = 'advisory' AND snapshot_version = 1 AND id = 1",
    )).not.toBe(expected);
  });

  it("accepts only explicitly enforced MySQL checks", () => {
    expect(isConstraintEnforced("YES")).toBe(true);
    expect(isConstraintEnforced("yes")).toBe(true);
    expect(isConstraintEnforced("NO")).toBe(false);
    expect(isConstraintEnforced(undefined)).toBe(false);
  });

  it.each(["pending", "active", "passed", "defeated", "cancelled"])(
    "permits advisory status %s",
    status => expect(isAdvisoryPolicyStatusAllowed(status)).toBe(true),
  );

  it.each(["queued", "executed", "binding", undefined])(
    "rejects binding-only or unknown advisory status %s",
    status => expect(isAdvisoryPolicyStatusAllowed(status)).toBe(false),
  );

  it("validates finalized advisory outcomes against deadline, quorum, and tallies", () => {
    const ended = new Date("2026-08-03T00:00:00.000Z");
    const now = new Date("2026-08-03T00:00:01.000Z");
    expect(isFinalizedAdvisoryOutcomeValid({
      status: "passed", endTime: ended, votesFor: 2, votesAgainst: 1, votesAbstain: 0, quorum: 1,
    }, now)).toBe(true);
    expect(isFinalizedAdvisoryOutcomeValid({
      status: "passed", endTime: new Date("2026-08-04T00:00:00.000Z"), votesFor: 2, votesAgainst: 1, votesAbstain: 0, quorum: 1,
    }, now)).toBe(false);
    expect(isFinalizedAdvisoryOutcomeValid({
      status: "passed", endTime: ended, votesFor: 0, votesAgainst: 0, votesAbstain: 0, quorum: 1,
    }, now)).toBe(false);
    expect(isFinalizedAdvisoryOutcomeValid({
      status: "defeated", endTime: ended, votesFor: 0, votesAgainst: 0, votesAbstain: 0, quorum: 1,
    }, now)).toBe(true);
    expect(isFinalizedAdvisoryOutcomeValid({
      status: "defeated", endTime: ended, votesFor: 2, votesAgainst: 1, votesAbstain: 0, quorum: 1,
    }, now)).toBe(false);
  });

  it("requires the exact one-column unique wallet index", () => {
    expect(isWalletUniqueIndexShapeValid([{
      INDEX_NAME: "ux_users_wallet_address",
      COLUMN_NAME: "walletAddress",
      SEQ_IN_INDEX: 1,
      NON_UNIQUE: 0,
    }])).toBe(true);
    expect(isWalletUniqueIndexShapeValid([])).toBe(false);
    expect(isWalletUniqueIndexShapeValid([{
      INDEX_NAME: "ux_users_wallet_address",
      COLUMN_NAME: "walletAddress",
      SEQ_IN_INDEX: 1,
      NON_UNIQUE: 1,
    }])).toBe(false);
    expect(isWalletUniqueIndexShapeValid([{
      INDEX_NAME: "some_marker_only_index",
      COLUMN_NAME: "walletAddress",
      SEQ_IN_INDEX: 1,
      NON_UNIQUE: 0,
    }])).toBe(false);
  });
});
