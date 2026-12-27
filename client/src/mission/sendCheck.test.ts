import { beforeEach, describe, expect, it, vi } from "vitest";

const getCode = vi.fn();
vi.mock("@/hooks/useWalletBalances", () => ({ getChainClient: () => ({ getCode }), useWalletBalances: () => ({}) }));
const { CHAINS } = await import("@/lib/config");
const { inspect } = await import("./sendCheck");

const me = "0x1111111111111111111111111111111111111111";
const friend = "0x2222222222222222222222222222222222222222";
// Same first and last characters as a listed address, which is how the list matches.
const attacker = `0x2dCDea${"0".repeat(27)}e9bdEC8`;
const tones = async (...a: Parameters<typeof inspect>) => (await inspect(...a)).map((f) => f.tone);

describe("check before you send", () => {
  beforeEach(() => {
    getCode.mockResolvedValue(undefined);
  });

  it("warns about a dangerous address before anything else is wrong", async () => {
    for (const [amount, held] of [["5", 10], ["5", 0], ["5", null], ["", 10]] as const) {
      expect((await inspect(attacker, amount, "HERO", 369, me, held))[0]?.text).toMatch(/^Don’t send to this address/);
      expect((await inspect(CHAINS[369].stakingCA, amount, "HERO", 369, me, held))[0]?.text).toMatch(/^That’s a HERO contract/);
    }
  });
  it("says so when the balance couldn't be read, and doesn't claim it is empty", async () => {
    const found = await inspect(friend, "5", "PLS", 369, me, null);
    expect(found).toHaveLength(1);
    expect(found[0].tone).toBe("care");
    expect(found[0].text).toContain("couldn’t check that you have this much PLS");
  });
  it("stops a bad address, a bad amount and more than you have", async () => {
    expect(await tones("0x123", "5", "HERO", 369, me, 10)).toEqual(["stop"]);
    expect(await tones(friend, "0", "HERO", 369, me, 10)).toEqual(["stop"]);
    expect(await tones(friend, "0", "HERO", 369, me, null)).toEqual(["stop"]);
    expect(await tones(friend, "11", "HERO", 369, me, 10)).toEqual(["stop"]);
  });
  it("cares about contracts, borrowed wallets, silence and sending your last coin", async () => {
    expect(await tones(friend, "5", "HERO", 369, me, 10)).toEqual(["ok"]);
    expect(await tones(friend, "10", "PLS", 369, me, 10)).toEqual(["care"]);
    for (const code of ["0x6001", "0xef0100ab"]) {
      getCode.mockResolvedValue(code);
      expect(await tones(friend, "5", "HERO", 369, me, 10)).toEqual(["care"]);
    }
    getCode.mockRejectedValue(new Error("down"));
    expect(await tones(friend, "5", "HERO", 369, me, 10)).toEqual(["care"]);
  });
});
