/** Start a proposal. Signing proves the wallet is yours; it never authorises a transaction. */
import { useState } from "react";
import { useLocation } from "wouter";
import { useAccount, useSignMessage } from "wagmi";
import { useAuth } from "@/_core/hooks/useAuth";
import { WalletButton } from "@/components/WalletButton";
import { HERO_INCIDENT_MAINTENANCE, HERO_INCIDENT_WRITE_BLOCKED_ERROR } from "@/lib/incident-flags";
import { trpc } from "@/lib/trpc";
import { sanitizeString } from "@/lib/validation";
import { Go } from "@/mission/Go";
import { Advisory, SIGN_IN_NOTE } from "./parts";

interface PendingBinding {
  walletAddress: string;
  challenge: string;
  message: string;
}

export default function CreateProposal() {
  const { user } = useAuth();
  const { address, isConnected } = useAccount();
  const { signMessageAsync, isPending: isSigning } = useSignMessage();
  const [, navigate] = useLocation();

  const validCategories = ["protocol", "treasury", "community", "emergency"] as const;
  const validChains = ["base", "pulsechain", "both"] as const;
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<"protocol" | "treasury" | "community" | "emergency">("protocol");
  const [chain, setChain] = useState<"base" | "pulsechain" | "both">("both");
  const [durationDays, setDurationDays] = useState(7);
  const [pendingBinding, setPendingBinding] = useState<PendingBinding | null>(null);
  const [error, setError] = useState("");
  const pendingForCurrentWallet = !!address
    && pendingBinding?.walletAddress.toLowerCase() === address.toLowerCase()
    ? pendingBinding
    : null;

  const createProposal = trpc.dao.proposals.create.useMutation({
    onSuccess: (data) => {
      if (!data.success && data.requiresConfirmation) {
        if (!data.bindingChallenge || !data.bindingMessage) {
          setPendingBinding(null);
          setError("The server did not issue a complete wallet-binding challenge.");
          return;
        }
        setPendingBinding({
          walletAddress: data.walletAddress,
          challenge: data.bindingChallenge,
          message: data.bindingMessage,
        });
        setError(data.message);
        return;
      }
      if (data.success && data.proposalId) {
        setPendingBinding(null);
        navigate(`/dao/proposals/${data.proposalId}`);
        return;
      }
      setError("Proposal creation did not return a valid proposal ID.");
    },
    onError: (err) => {
      setPendingBinding(null);
      setError(err.message);
    },
  });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (HERO_INCIDENT_MAINTENANCE) { setError(HERO_INCIDENT_WRITE_BLOCKED_ERROR); return; }

    if (!sanitizeString(title.trim())) { setError("Title is required"); return; }
    if (!sanitizeString(description.trim())) { setError("Description is required"); return; }
    if (!isConnected || !address) { setError("Connect your wallet to create a proposal"); return; }
    if (!user) { setError("Sign in to create a proposal"); return; }

    let walletSignature: `0x${string}` | undefined;
    if (pendingForCurrentWallet) {
      try {
        walletSignature = await signMessageAsync({ message: pendingForCurrentWallet.message });
      } catch (signatureError) {
        setError(signatureError instanceof Error ? signatureError.message : "Wallet signature was rejected");
        return;
      }
    }

    createProposal.mutate({
      title: sanitizeString(title.trim()),
      description: sanitizeString(description.trim()),
      walletAddress: address,
      category,
      chain,
      durationDays,
      governanceMode: "advisory",
      bindingChallenge: pendingForCurrentWallet?.challenge,
      walletSignature,
    });
  };

  const busy = isSigning ? "Sign the message in your wallet…" : createProposal.isPending ? "Sending…" : null;
  return (
    <div className="mcp">
      <header>
        <div>
          <h1>Suggest something</h1>
          <p>Put an idea in front of everyone and let them vote on it.</p>
        </div>
        <Go href="/dao/proposals" className="act ghost">Back to proposals</Go>
      </header>
      <div className="two">
        {!isConnected ? (
          <section className="pane key empty">
            <h2>Connect to put your name to it</h2>
            <p>Your wallet address shows as the author. Connecting only lets this page read it.</p>
            <WalletButton />
          </section>
        ) : !user ? (
          <section className="pane key empty"><h2>Suggestions need an account</h2><p>{SIGN_IN_NOTE}</p></section>
        ) : (
          <form onSubmit={handleSubmit} className="pane key form">
            <div>
              <label htmlFor="p-title">Title</label>
              <input id="p-title" className="text-in" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Say it in one line" maxLength={512} />
            </div>
            <div>
              <label htmlFor="p-body">What should happen, and why?</label>
              <textarea id="p-body" className="text-in" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What’s the problem, what do you want done, and how will we know it worked?" maxLength={10000} />
              <p className="hint">{description.length.toLocaleString("en-US")} of 10,000 characters</p>
            </div>
            <div className="trio">
              <div>
                <label htmlFor="p-cat">About</label>
                <select id="p-cat" className="text-in" value={category} onChange={(e) => { const v = e.target.value; if ((validCategories as readonly string[]).includes(v)) setCategory(v as typeof category); }}>
                  <option value="protocol">HERO itself</option><option value="treasury">Money</option><option value="community">Community</option><option value="emergency">Emergency</option>
                </select>
              </div>
              <div>
                <label htmlFor="p-chain">Who can vote</label>
                <select id="p-chain" className="text-in" value={chain} onChange={(e) => { const v = e.target.value; if ((validChains as readonly string[]).includes(v)) setChain(v as typeof chain); }}>
                  <option value="both">Both networks</option><option value="pulsechain">PulseChain only</option><option value="base">Base only</option>
                </select>
              </div>
              <div>
                <label htmlFor="p-days">Days to vote, 1 to 30</label>
                <input id="p-days" className="text-in" type="number" min={1} max={30} value={durationDays} onChange={(e) => setDurationDays(Math.max(1, Math.min(30, parseInt(e.target.value) || 7)))} />
              </div>
            </div>
            {error && <p role="alert" className="note warned">{error}</p>}
            {pendingForCurrentWallet && <p className="hint">One more step: sign a message to prove this wallet is yours. It’s free and can’t move anything.</p>}
            <button type="submit" className="act big" disabled={createProposal.isPending || isSigning}>{busy ?? (pendingForCurrentWallet ? "Sign and publish" : "Publish it")}</button>
          </form>
        )}
        <Advisory />
      </div>
    </div>
  );
}
