/** Votes you can take part in right now. The full history is on /dao/proposals. */
import { Go } from "@/mission/Go";
import { ProposalCard, useProposals } from "./dao/Proposals";
import { Advisory } from "./dao/parts";

export default function DAOProposals() {
  const { rows, loading, failed, snapshotFailed, retry } = useProposals("active");
  const open = rows.filter((p) => p.kind !== "legacy" && new Date(p.endTime).getTime() > Date.now());
  return (
    <div className="mcp">
      <header>
        <div>
          <h1>Open votes</h1>
          <p>What the community is deciding right now.</p>
        </div>
        <Go href="/dao/proposals" className="act ghost">See every proposal</Go>
      </header>
      <div className="two">
        <div className="stack">
          {snapshotFailed && <p className="warned">Snapshot didn’t answer, so votes held there are missing.</p>}
          {loading ? <section className="pane"><p className="dim">Looking for open votes…</p></section> : failed ? (
            <section className="pane empty"><h2>The votes didn’t load</h2><p>Our server didn’t answer.</p><button type="button" className="act" onClick={retry}>Try again</button></section>
          ) : open.length === 0 ? (
            <section className="pane key empty">
              <h2 className="!text-5xl">Nothing to vote on today</h2>
              <p>When someone opens a proposal it shows up here with the time left to vote. Got an idea? Start one.</p>
              <Go href="/dao/proposals/create" className="act">Suggest something</Go>
            </section>
          ) : open.map((p) => <ProposalCard key={`${p.kind}:${p.proposalId}`} p={p} />)}
        </div>
        <Advisory />
      </div>
    </div>
  );
}
