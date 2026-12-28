/** One proposal: read it, see the count, vote. */
import { useState } from "react";
import { useRoute } from "wouter";
import { useAccount, useChainId, useSignMessage } from "wagmi";
import { useAuth } from "@/_core/hooks/useAuth";
import { WalletButton } from "@/components/WalletButton";
import { IdentityBadge } from "@/components/WalletIdentity";
import { HERO_INCIDENT_MAINTENANCE } from "@/lib/incident-flags";
import { trpc } from "@/lib/trpc";
import { pct, shortAddress } from "@/mission/format";
import { Go } from "@/mission/Go";
import { Choice, Meter } from "@/mission/ui";
import { Advisory, day, network, SIGN_IN_NOTE, statusLabel, Tally } from "./parts";

interface PendingBinding {
  walletAddress: string;
  challenge: string;
  message: string;
}

export default function ProposalDetail() {
  const [, params] = useRoute("/dao/proposals/:id");
  const rawProposalId = params?.id || "";
  const proposalId = /^[A-Za-z0-9][A-Za-z0-9-]{2,63}$/.test(rawProposalId) ? rawProposalId : "";
  const { user } = useAuth();
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { signMessageAsync, isPending: isSigningBinding } = useSignMessage();
  const [votingChoice, setVotingChoice] = useState<"for" | "against" | "abstain" | null>(null);
  const [pendingBinding, setPendingBinding] = useState<PendingBinding | null>(null);

  const connectedChain = chainId === 369 ? "pulsechain" : chainId === 8453 ? "base" : null;
  const { data: proposal, isLoading } = trpc.dao.proposals.get.useQuery(
    { proposalId },
    { enabled: !!proposalId },
  );
  const proposalDbId = proposal?.id;
  const { data: myVote } = trpc.dao.votes.myVote.useQuery(
    { proposalDbId: proposalDbId! },
    { enabled: !!proposalDbId && !!user },
  );
  const { data: votes } = trpc.dao.votes.list.useQuery(
    { proposalDbId: proposalDbId! },
    { enabled: !!proposalDbId },
  );

  const utils = trpc.useUtils();
  const bindWallet = trpc.dao.wallet.bindForVoting.useMutation({
    onSuccess: async (data) => {
      if (!data.success && data.requiresConfirmation) {
        if (!data.bindingChallenge || !data.bindingMessage) {
          setPendingBinding(null);
          return;
        }
        setPendingBinding({
          walletAddress: data.walletAddress,
          challenge: data.bindingChallenge,
          message: data.bindingMessage,
        });
        return;
      }
      setPendingBinding(null);
      await utils.auth.me.invalidate();
    },
    onError: () => setPendingBinding(null),
  });
  const castVote = trpc.dao.votes.cast.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.dao.proposals.get.invalidate({ proposalId }),
        proposalDbId ? utils.dao.votes.list.invalidate({ proposalDbId }) : Promise.resolve(),
        proposalDbId ? utils.dao.votes.myVote.invalidate({ proposalDbId }) : Promise.resolve(),
      ]);
      setVotingChoice(null);
    },
  });

  if (isLoading) return <div className="mcp"><section className="pane"><p className="dim">Loading the proposal…</p></section></div>;
  if (!proposal) {
    return (
      <div className="mcp">
        <section className="pane empty">
          <h1>We can’t find that proposal</h1>
          <p>The link may be old or mistyped, or our server didn’t answer.</p>
          <Go href="/dao/proposals" className="act">See every proposal</Go>
        </section>
      </div>
    );
  }

  const totalVotes = proposal.votesFor + proposal.votesAgainst + proposal.votesAbstain;
  const endDate = new Date(proposal.endTime);
  const isActive = proposal.status === "active" && endDate > new Date();
  const quorumPct = proposal.quorum > 0 ? Math.min((totalVotes / proposal.quorum) * 100, 100) : 0;
  const isChainEligible = connectedChain !== null && (proposal.chain === "both" || proposal.chain === connectedChain);
  const hasVoted = !!myVote;
  const isBoundWallet = !!address && user?.walletAddress?.toLowerCase() === address.toLowerCase();
  const bindingForCurrentWallet = !!address
    && pendingBinding?.walletAddress.toLowerCase() === address.toLowerCase()
    ? pendingBinding
    : null;
  const canVotePolicy = proposal.advisoryVotingEnabled === true && proposal.governanceMode === "advisory" && proposal.snapshotVersion === 1;

  const requestWalletBinding = async () => {
    if (HERO_INCIDENT_MAINTENANCE || !address) return;
    let walletSignature: `0x${string}` | undefined;
    if (bindingForCurrentWallet) {
      try {
        walletSignature = await signMessageAsync({ message: bindingForCurrentWallet.message });
      } catch {
        return;
      }
    }
    bindWallet.mutate({
      walletAddress: address,
      bindingChallenge: bindingForCurrentWallet?.challenge,
      walletSignature,
    });
  };
  const handleVote = (choice: "for" | "against" | "abstain") => {
    if (HERO_INCIDENT_MAINTENANCE) return;
    if (!isConnected || !address || !user || !isBoundWallet || hasVoted || !connectedChain || !isChainEligible || !canVotePolicy) return;
    castVote.mutate({
      proposalDbId: proposal.id,
      proposalId: proposal.proposalId,
      voterAddress: address,
      choice,
      votingPower: 1,
      chain: connectedChain,
    });
  };

  const legacy = proposal.governanceMode === "legacy";
  return (
    <div className="mcp">
      <header>
        <div>
          <p className="flex flex-wrap gap-2 !pt-0 pb-3">
            <span className="tag">{statusLabel(proposal.status)}</span>
            <span className="tag">{network(proposal.chain)}</span>
            {legacy && <span className="tag">Kept as a record</span>}
          </p>
          <h1 translate="no">{proposal.title}</h1>
          <p>Suggested by {shortAddress(proposal.proposerAddress)}. {isActive ? "Voting ends" : "Voting ended"} {day(endDate)}.</p>
        </div>
        <Go href="/dao/proposals" className="act ghost">Every proposal</Go>
      </header>
      {proposal.bindingDisabledReason && <p className="hint">{proposal.bindingDisabledReason}</p>}
      <div className="two">
        <div className="stack">
          <section className="pane">
            <h2>The idea</h2>
            <p translate="no" className="max-w-[72ch] whitespace-pre-wrap break-words">{String(proposal.description ?? "")}</p>
          </section>
          <section className="pane">
            <h2>Who voted</h2>
            {votes?.length ? (
              <ul className="rows max-h-96 overflow-y-auto">
                {votes.map((vote) => (
                  <li key={vote.id}><IdentityBadge address={vote.voterAddress} /><span><b>{vote.choice === "for" ? "For" : vote.choice === "against" ? "Against" : "Abstained"}</b>{legacy && <small>{vote.votingPower.toLocaleString("en-US")} old voting weight</small>}</span></li>
                ))}
              </ul>
            ) : <p className="dim">Nobody yet.</p>}
          </section>
          <Advisory />
        </div>

        <div className="stack">
          <section className="pane">
            <h2>The count</h2>
            <Tally count={proposal} unit={legacy ? (n) => `${n.toLocaleString("en-US")} old weight` : undefined} />
            <div className="gauge">
              <b><span>Turnout needed</span><span className="num">{totalVotes.toLocaleString("en-US")} of {proposal.quorum.toLocaleString("en-US")}</span></b>
              <Meter percent={quorumPct} tone="gold" />
              <p>{quorumPct >= 100 ? "Enough people voted for this to count." : `${pct(quorumPct, 0)} of the way there. Below the line, the result doesn’t count.`}</p>
            </div>
          </section>

          {isActive && (
            <section className="pane key" aria-live="polite">
              <h2>Your vote</h2>
              {!canVotePolicy ? <p className="dim">This one is frozen and isn’t taking votes.</p> : !isConnected ? (
                <div className="grid justify-items-start gap-4"><p>Connect your wallet to vote. One account, one vote.</p><WalletButton /></div>
              ) : !user ? <p>{SIGN_IN_NOTE}</p> : !isBoundWallet ? (
                <div className="stack-s">
                  <p>First, link this wallet to your account. You sign a short message that proves it’s yours. It’s free and can’t move anything.</p>
                  {bindWallet.error && <p role="alert" className="warned">{bindWallet.error.message}</p>}
                  <button type="button" className="act big" onClick={requestWalletBinding} disabled={bindWallet.isPending || isSigningBinding || !address}>
                    {isSigningBinding ? "Sign the message in your wallet…" : bindWallet.isPending ? "Linking…" : bindingForCurrentWallet ? "Sign and link my wallet" : "Link my wallet"}
                  </button>
                </div>
              ) : !connectedChain ? <p>Switch your wallet to Base or PulseChain to vote.</p> : !isChainEligible ? <p>This vote is for {network(proposal.chain)}. Switch your wallet to it.</p> : hasVoted ? (
                <p className="say2">You voted {myVote?.choice === "abstain" ? "to abstain" : myVote?.choice}.</p>
              ) : (
                <div className="stack-s">
                  <Choice label="Your vote" value={votingChoice ?? ("" as "for")} onChange={setVotingChoice} options={[["for", "For"], ["against", "Against"], ["abstain", "Abstain"]]} />
                  {castVote.error && <p role="alert" className="warned">{castVote.error.message}</p>}
                  <button type="button" className="act big" onClick={() => votingChoice && handleVote(votingChoice)} disabled={!votingChoice || castVote.isPending}>
                    {castVote.isPending ? "Sending…" : !votingChoice ? "Pick one first" : `Vote ${votingChoice === "abstain" ? "to abstain" : votingChoice}`}
                  </button>
                  <p className="hint">You can’t change it afterwards.</p>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
