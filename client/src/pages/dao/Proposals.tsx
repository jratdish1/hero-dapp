/** Every proposal: community votes held here, older frozen records, and votes held on Snapshot. */
import { useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { shortAddress } from "@/mission/format";
import { Go } from "@/mission/Go";
import { Choice, Meter, Out } from "@/mission/ui";
import { Advisory, network, statusLabel } from "./parts";

const FILTERS = [["all", "All"], ["active", "Open"], ["pending", "Not open yet"], ["passed", "Passed"], ["executed", "Carried out"], ["defeated", "Not passed"]] as const;
type Filter = (typeof FILTERS)[number][0];
type RecordKind = "advisory" | "legacy" | "snapshot";

/** Exact wording is checked by server/dao-closeout-regression.test.ts. */
const KIND: Record<RecordKind, string> = {
  advisory: "Advisory v1 · one account, one vote",
  legacy: "Legacy frozen · no new voting or execution",
  snapshot: "External Snapshot",
};
const TALLY: Record<RecordKind, (n: string) => string> = {
  advisory: (n) => `${n} account votes`,
  legacy: (n) => `${n} historical voting-power units`,
  snapshot: (n) => `${n} external Snapshot votes`,
};

export function useProposals(filter: Filter = "all") {
  const here = trpc.dao.proposals.list.useQuery({ status: filter === "all" ? undefined : filter, limit: 100 });
  const snapshot = trpc.dao.snapshot.proposals.useQuery({ limit: 20 });
  const rows = useMemo(() => {
    const local = (here.data ?? []).map((p) => ({ ...p, kind: (p.governanceMode === "advisory" && p.snapshotVersion === 1 ? "advisory" : "legacy") as RecordKind, href: `/dao/proposals/${p.proposalId}`, why: p.bindingDisabledReason as string | null }));
    const outside = (snapshot.data ?? []).filter((p) => filter === "all" || p.status === filter).map((p) => ({ ...p, kind: "snapshot" as RecordKind, href: p.snapshotUrl, why: null as string | null }));
    return [...local, ...outside].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [here.data, snapshot.data, filter]);
  return { rows, loading: here.isLoading || snapshot.isLoading, failed: here.isError, snapshotFailed: snapshot.isError, retry: () => void here.refetch() };
}
export type ProposalRow = ReturnType<typeof useProposals>["rows"][number];

export function ProposalCard({ p }: { p: ProposalRow }) {
  const total = p.votesFor + p.votesAgainst + p.votesAbstain;
  const left = Math.ceil((new Date(p.endTime).getTime() - Date.now()) / 86_400_000);
  const when = p.kind === "legacy" ? "Kept as a record" : left <= 0 ? "Voting has ended" : left === 1 ? "Last day to vote" : `${left} days left`;
  return (
    <section className="pane">
      <p className="flex flex-wrap gap-2 pb-3">
        <span className="tag">{statusLabel(p.status)}</span>
        <span className="tag">{network(p.chain)}</span>
        <span className="tag dim">{KIND[p.kind]}</span>
      </p>
      <h2 translate="no">{p.title}</h2>
      <p className="dim">{p.description.slice(0, 200)}{p.description.length > 200 ? "…" : ""}</p>
      {p.kind === "legacy" && p.why && <p className="why">{p.why}</p>}
      {total > 0 && (
        <div className="stack-s pt-4">
          <Meter className="!h-3" tone="gold" percent={(p.votesFor / total) * 100} label={`${((p.votesFor / total) * 100).toFixed(0)}% voted for`} />
          <p className="hint">{((p.votesFor / total) * 100).toFixed(1)}% for, {((p.votesAgainst / total) * 100).toFixed(1)}% against. {TALLY[p.kind](total.toLocaleString("en-US"))}.</p>
        </div>
      )}
      <p className="flex flex-wrap items-center justify-between gap-3 pt-4">
        <span className="hint">{when}. Suggested by {shortAddress(p.proposerAddress)}</span>
        {p.kind === "snapshot" ? <Out href={p.href} className="act ghost">Open on Snapshot</Out> : <Go href={p.href} className="act ghost">{p.kind === "advisory" && p.status === "active" && left > 0 ? "Read and vote" : "Read it"}</Go>}
      </p>
    </section>
  );
}

export default function Proposals() {
  const [filter, setFilter] = useState<Filter>("all");
  const { rows, loading, failed, snapshotFailed, retry } = useProposals(filter);
  return (
    <div className="mcp">
      <header>
        <div>
          <h1>Proposals</h1>
          <p>Ideas from the community, and how people voted on them.</p>
        </div>
        <Go href="/dao/proposals/create" className="act">Suggest something</Go>
      </header>
      <Choice label="Show" value={filter} onChange={setFilter} options={FILTERS} />
      <div className="two">
        <div className="stack">
          {snapshotFailed && <p className="warned">Snapshot didn’t answer, so votes held there are missing.</p>}
          {loading ? <section className="pane"><p className="dim">Loading proposals…</p></section> : failed ? (
            <section className="pane empty"><h2>The proposals didn’t load</h2><p>Our server didn’t answer. Nothing you voted on is lost.</p><button type="button" className="act" onClick={retry}>Try again</button></section>
          ) : rows.length === 0 ? (
            <section className="pane empty">
              <h2>{filter === "all" ? "No proposals yet" : "Nothing in this list"}</h2>
              <p>{filter === "all" ? "Be the first to put an idea in front of everyone." : "Try another filter, or suggest something new."}</p>
              <Go href="/dao/proposals/create" className="act">Suggest something</Go>
            </section>
          ) : rows.map((p) => <ProposalCard key={`${p.kind}:${p.proposalId}`} p={p} />)}
        </div>
        <div className="stack">
          <Advisory />
          <section className="pane">
            <h2>Also on Snapshot</h2>
            <p className="pb-4">Some votes are held on Snapshot, an outside voting site. They show up in this list too.</p>
            <Out href="https://snapshot.org/#/hero-dao.eth" className="act ghost">HERO on Snapshot</Out>
          </section>
        </div>
      </div>
    </div>
  );
}
