/** Shared pieces of the voting pages. */
import { Meter } from "@/mission/ui";

const LABEL: Record<string, string> = {
  active: "Open", pending: "Not open yet", passed: "Passed", executed: "Carried out", defeated: "Not passed", cancelled: "Cancelled", queued: "Waiting",
};
export const statusLabel = (status: string) => LABEL[status] ?? status;

export const network = (chain: string) => (chain === "both" ? "Both networks" : chain === "base" ? "Base" : chain === "pulsechain" ? "PulseChain" : chain);
export const day = (d: Date | string | number) => new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

export const votes = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "vote" : "votes"}`;

export interface Count {
  votesFor: number;
  votesAgainst: number;
  votesAbstain: number;
}

/** For, against and abstained, each drawn to scale against everyone who voted. */
export function Tally({ count, unit = votes }: { count: Count; unit?: (n: number) => string }) {
  const total = count.votesFor + count.votesAgainst + count.votesAbstain;
  const rows = [["For", count.votesFor, "gold"], ["Against", count.votesAgainst, undefined], ["Abstained", count.votesAbstain, undefined]] as const;
  return (
    <div className="cmp !py-0">
      {rows.map(([label, n, tone]) => (
        <div key={label}>
          <span><b>{label}</b><span className="num">{unit(n)}{total > 0 ? `, ${((n / total) * 100).toFixed(1)}%` : ""}</span></span>
          <Meter className={label === "Abstained" ? "!h-3 dim" : "!h-3"} tone={tone} percent={total > 0 ? (n / total) * 100 : 0} />
        </div>
      ))}
    </div>
  );
}

/** What a vote here can and can't do. */
export function Advisory() {
  return (
    <section className="pane">
      <h2>How votes work here</h2>
      <ul className="rows">
        <li><span>One account, one vote<small>Holding more HERO doesn’t give you more say.</small></span></li>
        <li><span>Votes are advice<small>They tell the team what you want. They don’t move money or run anything on their own.</small></span></li>
        <li><span>Signing is free<small>You sign a short message to prove the wallet is yours. It can’t spend or approve anything.</small></span></li>
      </ul>
    </section>
  );
}

export const SIGN_IN_NOTE = "Voting needs a signed-in HERO account, and public sign-in isn’t open yet. You can read everything here without one.";
