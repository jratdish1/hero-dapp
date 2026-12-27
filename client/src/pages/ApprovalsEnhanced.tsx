/** Approvals: which known contracts can still spend your tokens. Reads real allowances, and hands revoking to Revoke.cash. */
import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { WalletButton } from "@/components/WalletButton";
import { HERO_INCIDENT_MAINTENANCE, HERO_INCIDENT_REVOKE_NOTE, HERO_INCIDENT_REVOKE_URL } from "@/lib/incident-flags";
import { scanApprovals, SPENDERS, type Approval, type ApprovalScan } from "@/mission/approvals";
import { qty, shortAddress } from "@/mission/format";
import { chainName } from "@/mission/Holdings";
import { Fresh, Token } from "@/mission/ui";
import { useWallet } from "@/mission/wallet";

function RevokeLink({ children, big }: { children: string; big?: boolean }) {
  return (
    <a href={HERO_INCIDENT_REVOKE_URL} target="_blank" rel="noopener noreferrer" data-testid="hero-incident-external-revoke" className={big ? "act big" : "act ghost"}>
      {children} <ExternalLink className="h-4 w-4" aria-hidden="true" />
    </a>
  );
}

function Row({ a }: { a: Approval }) {
  return (
    <li className="!items-start">
      <div className="grid gap-2">
        <Token
          symbol={a.token}
          name={<><b>{a.name}</b> can spend {a.amount === null ? <b className="text-[var(--warn)]">all your {a.token}</b> : <>{qty(a.amount)} {a.token}</>}</>}
          sub={`${chainName(a.chainId)}, ${shortAddress(a.address)}`}
        />
        <p className={a.concern === "danger" ? "font-semibold text-[var(--down)]" : "hint"}>{a.why}</p>
      </div>
    </li>
  );
}

function Result({ scan }: { scan: ApprovalScan }) {
  const danger = scan.found.filter((a) => a.concern === "danger").length;
  return (
    <>
      <p className="say2">
        {danger > 0
          ? `${danger} of these ${danger === 1 ? "needs" : "need"} to go now`
          : scan.found.length > 0
            ? `${scan.found.length} ${scan.found.length === 1 ? "contract approval is" : "contract approvals are"} open`
            : scan.incomplete.length > 0
              ? "Nothing found so far"
              : "None of the contracts we know about can spend your tokens"}
      </p>
      {scan.incomplete.length > 0 && <p className="warned pt-2">{scan.incomplete.map(chainName).join(" and ")} didn’t answer in full, so this isn’t the whole picture. Try again, or use Revoke.cash.</p>}
      <p className="hint pb-4 pt-2">Checked {scan.tokens} tokens against {scan.contracts} contracts we know about. Contracts we don’t know won’t show up here, so use Revoke.cash for the full list.</p>
      {scan.found.length > 0 && <ul className="rows">{scan.found.map((a) => <Row key={`${a.chainId}${a.address}${a.token}`} a={a} />)}</ul>}
    </>
  );
}

export default function ApprovalsEnhanced() {
  const { connected, address } = useWallet();
  const scan = useQuery({
    queryKey: ["mission-approvals", address?.toLowerCase()],
    enabled: connected && !!address,
    queryFn: () => scanApprovals(address!),
    staleTime: 60_000,
  });

  return (
    <div className="mcp">
      <header>
        <div>
          <h1>Approvals</h1>
          <p>See who can spend your tokens, and cut off anyone you don’t trust.</p>
        </div>
        {connected && <Fresh at={scan.dataUpdatedAt || undefined} onRefresh={() => void scan.refetch()} busy={scan.isFetching} what="Checked" />}
      </header>
      {HERO_INCIDENT_MAINTENANCE && (
        <div data-testid="hero-incident-revoke-note" className="note">
          <p>
            {HERO_INCIDENT_REVOKE_NOTE}{" "}
            <a href={HERO_INCIDENT_REVOKE_URL} target="_blank" rel="noopener noreferrer">Open revoke.cash</a>
          </p>
        </div>
      )}
      <div className="two">
        <section className="pane">
          {!connected ? (
            <div className="empty !p-2">
              <h2 className="!text-4xl">Check your wallet in a few seconds</h2>
              <p>Connect it and this page looks up {SPENDERS.length} contracts, including the old HERO Cards contracts you should never have open. It only reads. It can’t move anything.</p>
              <WalletButton />
            </div>
          ) : scan.isLoading ? (
            <p className="dim">Checking PulseChain and Base…</p>
          ) : scan.data ? (
            <Result scan={scan.data} />
          ) : (
            <p className="warned">The check didn’t finish. Try again, or use Revoke.cash.</p>
          )}
        </section>
        <section className="pane key">
          <h2>Cut one off</h2>
          <ol className="grid list-decimal gap-2 pb-5 pl-5">
            <li>Open Revoke.cash. It’s an independent site that lists every approval you’ve ever given.</li>
            <li>Connect the same wallet and pick the network.</li>
            <li>Press Revoke next to anything you don’t use, then sign. It costs a small network fee.</li>
          </ol>
          <RevokeLink big>Open Revoke.cash</RevokeLink>
          <p className="hint pt-4">An approval lets a contract take tokens from your wallet without asking again. It stays open until you close it, even years later.</p>
        </section>
      </div>
    </div>
  );
}
