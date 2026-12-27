/** Old delegate records, kept so the history stays public. Nobody can delegate votes today. */
import { trpc } from "@/lib/trpc";
import { shortAddress, whole } from "@/mission/format";
import { Go } from "@/mission/Go";

export default function Delegates() {
  const { data, isLoading, isError, refetch } = trpc.dao.delegates.list.useQuery({ limit: 100 });
  return (
    <div className="mcp">
      <header>
        <div>
          <h1>Delegates</h1>
          <p>People who once voted on behalf of others. Kept as a public record.</p>
        </div>
      </header>
      <div className="note">
        <b>You can’t hand your vote to someone else.</b>
        <p>Votes work one per account now, so delegating is switched off. Nothing on this page carries any weight today.</p>
      </div>
      <section className="pane">
        <h2>The record</h2>
        {isLoading ? <p className="dim">Loading…</p> : isError ? <p className="warned">The records didn’t load. <button type="button" className="text-[var(--teal)] underline" onClick={() => void refetch()}>Try again</button></p> : !data?.length ? (
          <p>There are no delegate records. <Go href="/dao/proposals">See the proposals instead</Go></p>
        ) : (
          <table>
            <thead><tr><th scope="col">Delegate</th><th scope="col">Old voting weight</th><th scope="col" className="hide">People they spoke for</th><th scope="col">Votes cast</th></tr></thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.id}>
                  <td><b>{d.displayName || shortAddress(d.address)}</b><small>{d.displayName ? shortAddress(d.address) : ""}{d.statement ? ` ${d.statement.slice(0, 120)}` : ""}</small></td>
                  <td>{whole(d.votingPower)}</td>
                  <td className="hide">{d.delegatorCount}</td>
                  <td>{d.proposalsVoted}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
