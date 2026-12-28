import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { networkAfterPairing, walletAppLinks } from "./walletConnectFlow";

const on = (...ids: number[]) => ids.map((id) => `eip155:${id}:0x1234567890AbcdEF1234567890aBcdef12345678`);

describe("network after a WalletConnect pairing", () => {
  it("moves to the network on screen when the phone approved it, whatever it listed first", () => {
    expect(networkAfterPairing(on(1, 369, 8453), 1, 369)).toBe(369);
    expect(networkAfterPairing(on(1, 369, 8453), 1, 8453)).toBe(8453);
    expect(networkAfterPairing(on(369, 1), 369, 369)).toBeNull();
  });
  it("uses the other HERO network when the phone doesn't have the one on screen", () => {
    expect(networkAfterPairing(on(1, 8453), 1, 369)).toBe(8453);
    expect(networkAfterPairing(on(8453, 1), 8453, 369)).toBeNull();
  });
  it("leaves the session alone when the phone approved neither, or nothing readable", () => {
    expect(networkAfterPairing(on(1), 1, 369)).toBeNull();
    expect(networkAfterPairing([], 1, 369)).toBeNull();
    expect(networkAfterPairing(["", "eip155"], 1)).toBeNull();
    expect(networkAfterPairing(on(1, 137), 1, 137)).toBeNull();
  });
});

describe("opening a wallet app on the same phone", () => {
  it("hands each wallet the whole pairing link, escaped", () => {
    const uri = "wc:abc@2?relay-protocol=irn&symKey=123";
    const links = walletAppLinks(uri);
    expect(links.map((l) => l.name)).toEqual(["MetaMask", "Trust Wallet", "Rainbow", "Another wallet"]);
    for (const { href } of links.slice(0, -1)) {
      expect(href).toMatch(/^https:\/\//);
      expect(new URL(href).searchParams.get("uri")).toBe(uri);
    }
    expect(links.at(-1)?.href).toBe(uri);
  });
  it("never turns anything but a pairing link into a button", () => {
    expect(walletAppLinks("javascript:alert(1)")).toEqual([]);
    expect(walletAppLinks("")).toEqual([]);
  });
});

describe("the connector's settings", () => {
  const source = readFileSync(resolve(import.meta.dirname, "wagmi.ts"), "utf8");
  it("names the site's real address and an icon that ships with it", () => {
    // Wallets compare this with the page's address and warn people when the two differ.
    expect(source).not.toContain("www.herobase.io");
    const icon = /icons: \["https:\/\/herobase\.io\/([^"]+)"\]/.exec(source)?.[1];
    expect(readFileSync(resolve(import.meta.dirname, "../../public", icon!)).subarray(1, 4).toString()).toBe("PNG");
  });
  it("doesn't end a phone's session at page load while wagmi has no storage", () => {
    expect(source).toMatch(/storage: null/);
    expect(source).toMatch(/isNewChainsStale: false/);
    expect(source).toMatch(/connectorList\.unshift\(walletConnectConnector\)/);
  });
});
