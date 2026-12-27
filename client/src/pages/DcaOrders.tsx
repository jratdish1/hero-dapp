/** Repeat buys: plan them, see what they'd get you, put them in a calendar. The app never buys on its own. */
import { useMemo, useState } from "react";
import { CalendarPlus } from "lucide-react";
import { toast } from "sonner";
import { useAccount } from "wagmi";
import { useAuth } from "@/_core/hooks/useAuth";
import { useNetwork } from "@/contexts/NetworkContext";
import { getHeroAddress, getTokenAddress, type SupportedChainId } from "@/lib/config";
import { trpc } from "@/lib/trpc";
import { isValidDcaAmount } from "@/lib/validation";
import { NATIVE, quoteSwap } from "@/mission/amm";
import { qty, usd } from "@/mission/format";
import { Go } from "@/mission/Go";
import { chainName } from "@/mission/Holdings";
import { usePools, usePriceBook } from "@/mission/market";
import { firstBuy, lastBuy, reminders, RHYTHMS, type Rhythm } from "@/mission/plan";
import { AmountField, Choice } from "@/mission/ui";
import { WPLS_TOKEN } from "@shared/tokens";

const COUNTS = [4, 8, 12, 26, 52] as const;
const CHOICES = (Object.keys(RHYTHMS) as Rhythm[]).map((r) => [r, RHYTHMS[r].label] as const);
const date = (d: Date) => d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

/** Plans kept on the server, for people who can sign in. They're notes: nothing on the server places the buys. */
function Saved({ wallet }: { wallet: string }) {
  const { chainId } = useNetwork();
  const list = trpc.dca.list.useQuery({ wallet, chainId });
  const change = trpc.dca.updateStatus.useMutation({
    onSuccess: () => void list.refetch(),
    onError: (e) => toast.error("That plan wasn’t changed", { description: e.message }),
  });
  if (list.isError) return <section className="pane"><h2>Saved plans</h2><p className="warned">Your plans didn’t load. {list.error.message}</p></section>;
  if (!list.data?.length) return null;
  return (
    <section className="pane">
      <h2>Saved plans</h2>
      <p className="hint pb-3">These are notes. Nobody buys for you when a date comes up.</p>
      <ul className="rows">
        {list.data.map((o) => {
          const every = Object.values(RHYTHMS).find((r) => r.seconds === o.intervalSeconds)?.label.toLowerCase() ?? `every ${Math.round(o.intervalSeconds / 3600)} hours`;
          return (
            <li key={o.id}>
              <span>
                <b>{qty(Number(o.amountPerInterval))} {o.tokenInSymbol} into {o.tokenOutSymbol}, {every}</b>
                <small>{o.totalIntervals} buys planned. {o.status === "active" ? "Active" : o.status === "paused" ? "On hold" : o.status === "completed" ? "Finished" : "Cancelled"}, saved {date(new Date(o.createdAt))}</small>
              </span>
              {(o.status === "active" || o.status === "paused") && (
                <span className="flex flex-wrap justify-end gap-2">
                  <button type="button" className="act ghost" disabled={change.isPending} onClick={() => change.mutate({ orderId: o.id, status: o.status === "active" ? "paused" : "active" })}>{o.status === "active" ? "Hold" : "Resume"}</button>
                  <button type="button" className="act ghost" disabled={change.isPending} onClick={() => change.mutate({ orderId: o.id, status: "cancelled" })}>Cancel plan</button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function DcaOrders() {
  const { chainId: current } = useNetwork();
  const chainId: SupportedChainId = current === 8453 ? 8453 : 369;
  const native = NATIVE[chainId];
  const { address } = useAccount();
  const { user } = useAuth();
  const { book } = usePriceBook();
  const pools = usePools(chainId);
  const [want, setWant] = useState<"HERO" | "VETS">("HERO");
  const token = chainId === 8453 ? "HERO" : want;
  const [amount, setAmount] = useState("");
  const [every, setEvery] = useState<Rhythm>("week");
  const [count, setCount] = useState<number>(12);

  const each = Number(amount) || 0;
  const start = useMemo(() => firstBuy(new Date(), every), [every]);
  const end = lastBuy(start, every, count);
  const nativeUsd = book[`${chainId}:${native}`]?.usd;
  const one = quoteSwap(pools.data ?? [], native, token, each);
  const all = quoteSwap(pools.data ?? [], native, token, each * count);
  const spread = one ? one.amountOut * count : 0;
  const extra = all ? spread - all.amountOut : 0;
  const ok = each > 0;

  const utils = trpc.useUtils();
  const save = trpc.dca.create.useMutation({
    onSuccess: () => {
      toast.success("Plan saved", { description: "It’s a note to yourself. You still make each buy." });
      void utils.dca.list.invalidate();
    },
    onError: (e) => toast.error("The plan wasn’t saved", { description: e.message }),
  });
  const savePlan = () => {
    const check = isValidDcaAmount(amount);
    if (!check.valid || !address) return void toast.error(check.error ?? "Connect a wallet first");
    save.mutate({
      walletAddress: address,
      tokenInAddress: chainId === 369 ? WPLS_TOKEN.address : getTokenAddress(8453, "WETH")!,
      tokenInSymbol: native,
      tokenOutAddress: token === "HERO" ? getHeroAddress(chainId)! : getTokenAddress(369, "VETS")!,
      tokenOutSymbol: token,
      amountPerInterval: amount.replace(/\.$/, ""),
      intervalSeconds: RHYTHMS[every].seconds,
      totalIntervals: count,
    });
  };
  const toCalendar = () => {
    const file = reminders({
      start, every, count, now: new Date(), url: "https://herobase.io/swap",
      title: `Buy ${token} with ${qty(each)} ${native}`,
      notes: `Your repeat buy on ${chainName(chainId)}. Check the price and the fees first: https://herobase.io/swap`,
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([file], { type: "text/calendar" }));
    link.download = `${token.toLowerCase()}-repeat-buys.ics`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    toast.success("Calendar file ready", { description: "Open it to add the reminders." });
  };

  return (
    <div className="mcp">
      <header>
        <div>
          <h1>Repeat buys</h1>
          <p>Buy the same amount on a rhythm instead of guessing the right day. Traders call it dollar-cost averaging, or DCA.</p>
        </div>
      </header>
      <div className="note">
        <b>You make each buy yourself.</b>
        <p>This page plans them and reminds you. It never holds your money and never trades for you.</p>
      </div>
      <div className="two">
        <section className="pane key">
          <h2>Your plan</h2>
          <div className="stack-s">
            {chainId === 369 && <Choice label="What to buy" value={want} onChange={setWant} options={[["HERO", "Buy HERO"], ["VETS", "Buy VETS"]]} />}
            <AmountField id="dca-amount" label="Spend each time" unit={native} value={amount} onChange={setAmount} under={nativeUsd && ok ? usd(each * nativeUsd) : "\u00a0"} />
            <Choice label="How often" value={every} onChange={setEvery} options={CHOICES} />
            <Choice label="How many buys" value={String(count)} onChange={(v) => setCount(Number(v))} options={COUNTS.map((n) => [String(n), `${n} buys`] as const)} />
            <button type="button" className="act big" disabled={!ok} onClick={toCalendar}><CalendarPlus className="h-5 w-5" aria-hidden="true" />Add reminders to my calendar</button>
            {user && address && <button type="button" className="act ghost" disabled={!ok || save.isPending} onClick={savePlan}>{save.isPending ? "Saving…" : "Save this plan to my account"}</button>}
          </div>
        </section>
        <section className="pane" aria-live="polite">
          <h2>What it adds up to</h2>
          {!ok ? <p className="dim">Enter an amount to see the whole plan.</p> : (
            <>
              <p className="say2">{qty(each * count)} {native} over {count} buys{nativeUsd ? `, about ${usd(each * count * nativeUsd)} today` : ""}.</p>
              <dl className="facts">
                <div><dt>First reminder</dt><dd>{date(start)}</dd></div>
                <div><dt>Last one</dt><dd>{date(end)}</dd></div>
                {one && <div><dt>Each buy gets, at today’s price</dt><dd>{qty(one.amountOut)} {token}</dd></div>}
                {one && <div><dt>All of them</dt><dd>{qty(spread)} {token}</dd></div>}
              </dl>
              {!one ? <p className="hint">{pools.isLoading ? "Reading the pools…" : "The pools aren’t answering, so there’s no estimate right now."}</p> : (
                <>
                  {one.heroFee === null && token === "HERO" && <p className="warned">HERO’s own fee couldn’t be read, so you’ll probably get less than this.</p>}
                  {all && extra / all.amountOut > 0.005 && <p>One big buy today would get you about {qty(all.amountOut)}. Smaller buys push the price less, so the plan comes out {qty(extra)} {token} ahead if the price stays put.</p>}
                  <p className="hint pt-3">The price won’t stay put. You could end up with more or less than this. Network fees are extra, once per buy.</p>
                </>
              )}
              <p className="pt-4"><Go href="/swap" className="act ghost">Make the first buy now</Go></p>
            </>
          )}
        </section>
      </div>
      {user && address && <Saved wallet={address} />}
    </div>
  );
}
