/** One free spin a day. The server picks the prize; this page only draws it. */
import React, { useState, useEffect, useCallback, useRef } from "react";
import { toast } from "sonner";
import { useAccount } from "wagmi";
import { WalletButton } from "@/components/WalletButton";
import { trpc } from "@/lib/trpc";
import { pct, qty, shortAddress } from "@/mission/format";
import { Go } from "@/mission/Go";
import { Out } from "@/mission/ui";

interface Segment {
  id: string;
  label: string;
  color: string;
  weight: number;
  rewardType: string;
  rewardValue: string;
  tier?: string;
}

interface SpinResult {
  segmentId: string;
  segmentLabel: string;
  rewardType: string;
  rewardValue: string;
  finalRewardValue: string;
  multiplier: number;
  streakAtSpin: number;
  claimable: boolean;
  claimId?: string;
  nftTier: string;
  rngProof: {
    blockHash: string;
    blockNumber: number;
    proofHash: string;
    chain: string;
    timestamp: string;
    value: number;
    seed: string;
  };
  spinTimestamp: number;
}

interface SpinStats {
  totalSpins: number;
  currentStreak: number;
  longestStreak: number;
  totalHeroEarned: number;
  totalBurned: number;
  nftTier: string;
}

function WheelCanvas({
  segments,
  rotation,
  size = 340,
}: {
  segments: Segment[];
  rotation: number;
  size?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const center = size / 2;
    const radius = center - 10;
    if (!segments || segments.length === 0) return;
    const totalWeight = segments.reduce((s, seg) => s + seg.weight, 0);

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(center, center);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.translate(-center, -center);

    let startAngle = -Math.PI / 2;
    segments.forEach((seg) => {
      const sliceAngle = (seg.weight / totalWeight) * 2 * Math.PI;
      ctx.beginPath();
      ctx.moveTo(center, center);
      ctx.arc(center, center, radius, startAngle, startAngle + sliceAngle);
      ctx.closePath();
      ctx.fillStyle = seg.color;
      ctx.fill();
      ctx.strokeStyle = '#0a0a0c';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Label
      ctx.save();
      ctx.translate(center, center);
      ctx.rotate(startAngle + sliceAngle / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px sans-serif';
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 4;
      ctx.fillText(seg.label, radius - 15, 4);
      ctx.restore();

      startAngle += sliceAngle;
    });

    ctx.restore();

    // Pointer triangle
    ctx.beginPath();
    ctx.moveTo(center - 10, 5);
    ctx.lineTo(center + 10, 5);
    ctx.lineTo(center, 25);
    ctx.closePath();
    ctx.fillStyle = '#f5c842';
    ctx.fill();
    ctx.strokeStyle = '#0a0a0c';
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [segments, rotation, size]);

  return <canvas ref={canvasRef} width={size} height={size} className="mx-auto" role="img" aria-label="Prize wheel" />;
}

const STREAKS = [[3, "1.2"], [7, "1.5"], [14, "2"], [30, "3"]] as const;
const isHero = (type: string) => type === "hero_tokens" || type === "jackpot";
const LOADING: Segment[] = [{ id: "loading", label: "Loading", color: "#24272f", weight: 1, rewardType: "nothing", rewardValue: "0" }];

function Result({ result, streak }: { result: SpinResult; streak: number }) {
  const won = result.rewardType !== "nothing";
  const share = `https://twitter.com/intent/tweet?text=${encodeURIComponent(`I just won ${isHero(result.rewardType) ? `${result.finalRewardValue} HERO` : result.segmentLabel} on the @HeroBase_io daily spin. Day ${streak} of my streak. #HERO #PulseChain #BASE`)}&url=${encodeURIComponent("https://herobase.io/spin")}`;
  return (
    <div role="status" className={won ? "good" : "note"}>
      <p className="say2">{isHero(result.rewardType) ? `You won ${Number(result.finalRewardValue).toLocaleString("en-US")} HERO` : won ? `You won: ${result.segmentLabel}` : "No prize this time. Come back tomorrow."}</p>
      {result.multiplier > 1 && <p>That’s {Number(result.rewardValue).toLocaleString("en-US")} times {result.multiplier} for your streak.</p>}
      {won && <p><Out href={share}>Tell people on X</Out></p>}
      {result.rngProof && (
        <details>
          <summary className="min-h-11 cursor-pointer pt-2.5 text-[var(--teal)]">How this prize was picked</summary>
          <dl className="facts">
            <div><dt>Block</dt><dd>{result.rngProof.blockNumber}</dd></div>
            <div><dt>Block hash</dt><dd><code>{result.rngProof.blockHash}</code></dd></div>
            <div><dt>Proof</dt><dd><code>{result.rngProof.proofHash}</code></dd></div>
          </dl>
          <Out href={`https://scan.pulsechain.com/block/${result.rngProof.blockNumber}`}>See the block on PulseScan</Out>
        </details>
      )}
    </div>
  );
}

export default function SpinWheel() {
  const { address: walletAddress, isConnected: walletConnected } = useAccount();
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [result, setResult] = useState<SpinResult | null>(null);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [stats, setStats] = useState<SpinStats>({ totalSpins: 0, currentStreak: 0, longestStreak: 0, totalHeroEarned: 0, totalBurned: 0, nftTier: 'bronze' });
  const [canSpin, setCanSpin] = useState(true);
  const [canBurn, setCanBurn] = useState(false);
  const [burnCost, setBurnCost] = useState('0');
  const [serviceMessage, setServiceMessage] = useState<string | null>(null);
  const spinTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // tRPC queries
  const eligibilityQuery = trpc.spin.canSpin.useQuery(
    { wallet: walletAddress || '' },
    { enabled: !!walletAddress, refetchOnWindowFocus: true }
  );

  const wheelQuery = trpc.spin.wheel.useQuery(
    { wallet: walletAddress },
    { enabled: true }
  );

  const historyQuery = trpc.spin.history.useQuery(
    { wallet: walletAddress || '' },
    { enabled: !!walletAddress }
  );

  const leaderboardQuery = trpc.spin.leaderboard.useQuery();

  const spinMutation = trpc.spin.execute.useMutation();

  // Update state from queries
  useEffect(() => {
    if (eligibilityQuery.data) {
      setCanSpin(eligibilityQuery.data.eligible);
      setCanBurn(eligibilityQuery.data.canBurnForSpin);
      setBurnCost(eligibilityQuery.data.burnCost);
      setServiceMessage(eligibilityQuery.data.serviceMessage ?? null);
    }
  }, [eligibilityQuery.data]);

  useEffect(() => {
    if (wheelQuery.data) {
      setSegments(wheelQuery.data.segments);
    }
  }, [wheelQuery.data]);

  useEffect(() => {
    if (historyQuery.data) {
      setStats(historyQuery.data.stats);
    }
  }, [historyQuery.data]);

  // Cleanup
  useEffect(() => {
    return () => { if (spinTimeoutRef.current) clearTimeout(spinTimeoutRef.current); };
  }, []);

  const handleSpin = useCallback(async (burnForSecond = false) => {
    if (spinning || serviceMessage || (!canSpin && !burnForSecond) || !walletConnected) return;

    setSpinning(true);
    setResult(null);

    try {
      const spinResult = await spinMutation.mutateAsync({
        wallet: walletAddress || '',
        chain: 'pulsechain',
        burnForSecondSpin: burnForSecond,
      });

      // Animate to winning segment
      const totalWeight = segments.reduce((s, seg) => s + seg.weight, 0);
      const winnerIndex = segments.findIndex(s => s.id === spinResult.segmentId);
      if (winnerIndex < 0) {
        toast.error('Invalid spin result. Please try again.');
        setSpinning(false);
        return;
      }
      let winnerStartAngle = 0;
      for (let i = 0; i < winnerIndex; i++) {
        winnerStartAngle += (segments[i].weight / totalWeight) * 360;
      }
      const winnerSliceAngle = (segments[winnerIndex]?.weight || 1) / totalWeight * 360;
      const winnerMidAngle = winnerStartAngle + winnerSliceAngle / 2;
      const targetAngle = 360 - winnerMidAngle;
      const spins = 5 + Math.floor(Math.random() * 3);
      const finalRotation = spins * 360 + targetAngle;

      setRotation(finalRotation);

      spinTimeoutRef.current = setTimeout(() => {
        setResult(spinResult as SpinResult);
        setSpinning(false);
        setCanSpin(false);
        setCanBurn(true);
        // Refetch data
        eligibilityQuery.refetch();
        historyQuery.refetch();
        leaderboardQuery.refetch();

        // Show toast based on result
        if (spinResult.rewardType === 'jackpot') {
          toast.success(`Jackpot! ${spinResult.finalRewardValue} HERO`, { duration: 10000 });
        } else if (spinResult.rewardType === 'hero_tokens') {
          toast.success(`Won ${spinResult.finalRewardValue} HERO. ${spinResult.multiplier > 1 ? `(${spinResult.multiplier}x streak bonus)` : ''}`);
        } else if (spinResult.rewardType === 'nothing') {
          toast.info("No prize this time.");
        }
      }, 4500);
    } catch (err: unknown) {
      setSpinning(false);
      toast.error("Spin failed", { description: (err instanceof Error ? err.message : String(err)) || "Please try again" });
    }
  }, [spinning, serviceMessage, canSpin, walletConnected, walletAddress, segments, spinMutation, eligibilityQuery, historyQuery, leaderboardQuery]);

  const weight = segments.reduce((s, seg) => s + seg.weight, 0);
  const nextStreak = STREAKS.find(([days]) => days > stats.currentStreak);
  return (
    <div className="mcp">
      <header>
        <div>
          <h1>Daily spin</h1>
          <p>One free spin a day. Come back day after day and your HERO prizes grow.</p>
        </div>
      </header>
      <div className="two">
        <div className="stack">
        <section className="pane key grid gap-5">
          <WheelCanvas segments={segments.length > 0 ? segments : LOADING} rotation={rotation} size={340} />
          {result && <Result result={result} streak={stats.currentStreak} />}
          {serviceMessage ? <div className="note"><b className="warned">Spins are off for now</b><p>{serviceMessage}</p></div> : !walletConnected ? (
            <div className="grid justify-items-center gap-3 text-center"><p>Connect a wallet so we know whose spin it is.</p><WalletButton /></div>
          ) : (
            <button type="button" className="act big" onClick={() => handleSpin(false)} disabled={spinning || !canSpin}>{spinning ? "Spinning…" : canSpin ? "Spin" : "You’ve had today’s spin"}</button>
          )}
          {result?.rewardType === "nothing" && canBurn && !serviceMessage && (
            <button type="button" className="act ghost" onClick={() => handleSpin(true)}>Burn {burnCost} HERO for another spin</button>
          )}
        </section>
          <section className="pane">
            <h2>Longest streaks</h2>
            {leaderboardQuery.data?.length ? (
              <ol className="rows">{leaderboardQuery.data.slice(0, 10).map((e: { wallet: string; currentStreak: number }) => <li key={e.wallet}><code>{shortAddress(e.wallet)}</code><b className="num">{e.currentStreak} days</b></li>)}</ol>
            ) : <p className="dim">Nobody has one going yet.</p>}
            {stats.totalSpins > 0 && <p className="hint pt-3">You’ve spun {stats.totalSpins} times and won {qty(stats.totalHeroEarned)} HERO.</p>}
          </section>
        </div>
        <div className="stack">
          <section className="pane">
            <h2>Your streak</h2>
            <p className="big-n">{stats.currentStreak} {stats.currentStreak === 1 ? "day" : "days"}</p>
            <p className="dim">{nextStreak ? `${nextStreak[0] - stats.currentStreak} more and HERO prizes are multiplied by ${nextStreak[1]}.` : "You’re at the top. HERO prizes are tripled."} Your best is {stats.longestStreak}.</p>
            <ul className="rows pt-4">
              {STREAKS.map(([days, x]) => <li key={days} className={stats.currentStreak >= days ? "text-[var(--gold-type)]" : undefined}><span>{days} days in a row</span><b className="num">{x} times</b></li>)}
            </ul>
          </section>
          {segments.length > 0 && (
            <section className="pane">
              <h2>Your chances</h2>
              <table>
                <thead><tr><th scope="col">Prize</th><th scope="col">Chance</th></tr></thead>
                <tbody>{[...segments].sort((a, b) => b.weight - a.weight).map((seg) => <tr key={seg.id}><td>{seg.label}</td><td>{pct((seg.weight / weight) * 100)}</td></tr>)}</tbody>
              </table>
              <p className="hint pt-3">You’re on the {stats.nftTier} wheel. Hold 3 HERO Cards for silver or 10 for gold. <Go href="/nft-mint">About the cards</Go></p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
