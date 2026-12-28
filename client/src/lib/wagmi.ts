import { http, fallback, createConfig } from "wagmi";
import type { Chain } from "viem";
import { injected } from "wagmi";
import { mainnet } from "wagmi/chains";
import {
  metaMask,
  coinbaseWallet,
  walletConnect,
  safe,
} from "@wagmi/connectors";

// ─── PulseChain Definition ──────────────────────────────────────────────
export const pulsechain = {
  id: 369,
  name: "PulseChain",
  nativeCurrency: { name: "Pulse", symbol: "PLS", decimals: 18 },
  rpcUrls: {
    default: {
      http: [
        // First on purpose: a wallet that adds the network is handed only this one.
        "https://rpc.pulsechain.com",
        "https://rpc-pulsechain.g4mm4.io",
        "https://pulsechain-rpc.publicnode.com",
      ],
    },
  },
  blockExplorers: {
    default: { name: "PulseScan", url: "https://scan.pulsechain.com" },
  },
} as const satisfies Chain;

// ─── Base Chain Definition ──────────────────────────────────────────────
export const base = {
  id: 8453,
  name: "Base",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: {
      http: [
        "https://mainnet.base.org",
        "https://base-rpc.publicnode.com",
        "https://1rpc.io/base",
      ],
    },
  },
  blockExplorers: {
    default: { name: "BaseScan", url: "https://basescan.org" },
  },
} as const satisfies Chain;

// ─── WalletConnect Project ID ───────────────────────────────────────────
// Get a free Project ID at https://cloud.reown.com
// Set via VITE_WALLETCONNECT_PROJECT_ID environment variable
const wcProjectId = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || "";

// ─── Build Connectors ───────────────────────────────────────────────────
// Always include core connectors; WalletConnect only if Project ID is set
const connectorList = [
  // Injected — catches any browser-extension wallet (MetaMask, Rabby, Brave, etc.)
  injected(),
  // MetaMask — dedicated deep-link + SDK connector
  metaMask(),
  // Coinbase Wallet — browser extension + mobile deep-link
  coinbaseWallet({ appName: "HERO Dapp" }),
  // Safe (Gnosis Safe) — for multisig/DAO treasury wallets
  safe(),
];

// Only add WalletConnect if a Project ID is configured
// WalletConnect enables: Trust Wallet, Ledger, Trezor, Rainbow, 300+ mobile wallets
if (wcProjectId) {
  // @wagmi/connectors and wagmi currently resolve the same connector runtime
  // through distinct peer-dependency type instances. Normalize only at this
  // well-defined connector boundary; runtime shape is validated by createConfig.
  const walletConnectConnector = walletConnect({
    projectId: wcProjectId,
    metadata: {
      name: "HERO Dapp",
      description: "HERO tools for PulseChain and Base, built for veterans by veterans",
      // The site's real address. Wallets warn people when this and the page differ.
      url: "https://herobase.io",
      icons: ["https://herobase.io/mission/mark-128.png"],
    },
    showQrModal: false,
    // Without storage (below), wagmi can't tell that a session is current. It would call every
    // one stale and end it at the next page load, or seconds after the phone connects.
    isNewChainsStale: false,
  }) as unknown as (typeof connectorList)[number];
  // First, so a slow connector ahead of it can't delay restoring a phone's session.
  connectorList.unshift(walletConnectConnector);
}

// ─── RPC Failsafe Configuration ────────────────────────────────────────
// Using viem's `fallback` transport: if primary RPC fails or times out,
// automatically falls through to the next RPC in the list.
// Each http() transport has a 10s timeout. If it fails, next one is tried.
// This ensures the dapp stays functional even if one RPC provider goes down.

const pulseChainTransport = fallback([
  // First because the site's Content-Security-Policy allows it.
  http("https://rpc.pulsechain.com", {
    timeout: 10_000,
    retryCount: 1,
    retryDelay: 500,
  }),
  http("https://rpc-pulsechain.g4mm4.io", {
    timeout: 10_000,
    retryCount: 1,
    retryDelay: 500,
  }),
  http("https://pulsechain-rpc.publicnode.com", {
    timeout: 12_000,
    retryCount: 1,
    retryDelay: 1000,
  }),
]);

const baseTransport = fallback([
  http("https://mainnet.base.org", {
    timeout: 10_000,
    retryCount: 1,
    retryDelay: 500,
  }),
  http("https://base-rpc.publicnode.com", {
    timeout: 10_000,
    retryCount: 1,
    retryDelay: 500,
  }),
  http("https://1rpc.io/base", {
    timeout: 12_000,
    retryCount: 1,
    retryDelay: 1000,
  }),
]);

const mainnetTransport = fallback(
  mainnet.rpcUrls.default.http.map((url) =>
    http(url, {
      timeout: 10_000,
      retryCount: 1,
      retryDelay: 500,
    })
  )
);

// ─── Wagmi Config ───────────────────────────────────────────────────────
// On page load wagmi asks each connector whether the wallet still trusts this site
// and, if so, connects again. That only reads the address: every transaction and
// signature still needs a yes in the wallet. "Disconnect" ends a WalletConnect session.
export const wagmiConfig = createConfig({
  chains: [mainnet, pulsechain, base],
  connectors: connectorList,
  transports: {
    [mainnet.id]: mainnetTransport,
    [pulsechain.id]: pulseChainTransport,
    [base.id]: baseTransport,
  },
  // Nothing about the wallet is kept by wagmi between visits.
  storage: null,
});

// ─── Export helpers ─────────────────────────────────────────────────────
export const hasWalletConnect = Boolean(wcProjectId);

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
