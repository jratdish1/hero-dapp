/** Stake HERO, get paid in DAI. Leaving always works, even while new stakes are paused. */
import { useState, useEffect } from "react";
import { useAccount, useSwitchChain } from "wagmi";
import { formatUnits, parseUnits } from "viem";
import { toast } from "sonner";
import { WalletButton } from "@/components/WalletButton";
import { useLanguage } from "@/contexts/LanguageContext";
import { useNetwork } from "@/contexts/NetworkContext";
import { useStakingStats, useUserStake, useStakingActions, formatHero, formatDai, formatLockPeriod, useCountdown } from "@/hooks/useStaking";
import { getChainConfig, type SupportedChainId } from "@/lib/config";
import { getExplorerAddressUrl, getExplorerTokenUrl, getExplorerTxUrl } from "@/lib/external-links";
import { HERO_STAKE_NEW_DEPOSITS_ENABLED, STAKE_PAUSED_MESSAGE, STAKE_PAUSED_DETAIL } from "@/lib/securityContainment";
import { earlyExitPenalty } from "@/lib/stakingExit";
import { isValidAmount, isValidChainId } from "@/lib/validation";
import { pct, qty, shortAddress, usd } from "@/mission/format";
import { chainName } from "@/mission/Holdings";
import { useWallet } from "@/mission/wallet";
import { usePriceBook } from "@/mission/market";
import { stakeRate } from "@/mission/stakeRate";
import { AmountField, Choice, Out } from "@/mission/ui";

const num = (v?: bigint) => (v === undefined ? undefined : Number(formatUnits(v, 18)));

export default function HeroStake() {
  const { isConnected } = useAccount();
  const { chainId } = useNetwork();
  const { switchChain } = useSwitchChain();
  const activeChainId: SupportedChainId = isValidChainId(chainId) ? chainId : 8453;
  const { heroCA, stakingCA } = getChainConfig(activeChainId)!;

  const stats = useStakingStats(activeChainId);
  const user = useUserStake(activeChainId);
  const actions = useStakingActions(activeChainId);
  const countdown = useCountdown(user.unlockTime);
  const { book } = usePriceBook();
  const wallet = useWallet();
  const { t } = useLanguage();
  const newStakesPaused = !HERO_STAKE_NEW_DEPOSITS_ENABLED;

  const [stakeAmount, setStakeAmount] = useState("");
  const [unstakeAmount, setUnstakeAmount] = useState("");
  const [activeTab, setActiveTab] = useState<"stake" | "unstake" | "rewards">(newStakesPaused ? "unstake" : "stake");

  // Refetch on confirmed tx
  useEffect(() => {
    if (actions.isSuccess) {
      user.refetchAll();
      wallet.refresh();
      setStakeAmount("");
      setUnstakeAmount("");
    }
  }, [actions.isSuccess]);

  const handleStake = async () => {
    if (newStakesPaused) {
      toast.error(t(STAKE_PAUSED_MESSAGE), { description: t(STAKE_PAUSED_DETAIL) });
      return;
    }
    if (!isValidAmount(stakeAmount)) {
      toast.error("Enter an amount to stake");
      return;
    }
    try {
      const amountBigInt = parseUnits(stakeAmount, 18);
      // Balance check before transaction
      if (user.heroBalance !== undefined && amountBigInt > user.heroBalance) {
        toast.error("Insufficient HERO balance", { description: `You have ${formatHero(user.heroBalance)} HERO but tried to stake ${stakeAmount}` });
        return;
      }

      // Check allowance
      if (!user.heroAllowance || user.heroAllowance < amountBigInt) {
        toast.info("Approving HERO for staking...", { description: "Please confirm the approval in your wallet" });
        await actions.approve(stakeAmount);
        toast.success("Approval confirmed! Now staking...");
        // Approval waits for an on-chain receipt; refresh the allowance before staking.
        await user.refetchAll();
      }

      toast.info("Staking HERO...", { description: `Staking ${stakeAmount} HERO` });
      await actions.stake(stakeAmount);
      toast.success("Staked successfully!", {
        description: `${stakeAmount} HERO is now earning DAI rewards`,
      });
    } catch (err: any) {
      const msg = err?.shortMessage || err?.message || "Transaction failed";
      toast.error("Stake failed", { description: msg });
    }
  };

  const handleUnstake = async () => {
    if (!isValidAmount(unstakeAmount)) {
      toast.error("Enter an amount to unstake");
      return;
    }
    try {
      const amountBigInt = parseUnits(unstakeAmount, 18);
      // Balance check before unstake
      if (user.stakedAmount !== undefined && amountBigInt > user.stakedAmount) {
        toast.error("Insufficient staked balance", { description: `You have ${formatHero(user.stakedAmount)} HERO staked but tried to unstake ${unstakeAmount}` });
        return;
      }
      // The hook re-reads isLocked on-chain and refuses a penalised withdraw;
      // this early return only keeps the message specific.
      if (!user.isUnlocked) {
        toast.error("Still locked — plain unstake would cost you", {
          description: `Unstaking now pays ${penaltyPct}% (${formatHero(earlyExitPenalty(amountBigInt, penaltyBpsOrDefault))} HERO) to the staking treasury. Use "Withdraw without penalty" instead.`,
        });
        return;
      }

      toast.info("Unstaking HERO...");
      await actions.unstake(unstakeAmount);
      toast.success("Unstaked successfully!", {
        description: "Lock period over: full principal returned",
      });
    } catch (err: any) {
      const msg = err?.shortMessage || err?.message || "Transaction failed";
      toast.error("Unstake failed", { description: msg });
    }
  };

  const runPenaltyFreeExit = async (skipClaim: boolean) => {
    try {
      toast.info(skipClaim ? "Withdrawing principal..." : "Claiming DAI, then withdrawing principal...");
      await actions.emergencyWithdraw({ skipClaim });
      toast.success("Withdrawal complete", { description: "Full staked HERO returned with no penalty" });
    } catch (err: any) {
      const msg = err?.shortMessage || err?.message || "Transaction failed";
      if (skipClaim) {
        toast.error("Withdraw failed", { description: msg });
        return;
      }
      toast.error("Withdraw stopped", {
        description: `${msg}. If the DAI claim keeps failing you can withdraw the principal alone; unclaimed DAI is then forfeited.`,
        action: { label: "Withdraw principal only", onClick: () => void runPenaltyFreeExit(true) },
      });
    }
  };

  const handleClaim = async () => {
    try {
      toast.info("Claiming DAI rewards...");
      await actions.claimRewards();
      toast.success("Rewards claimed!", {
        description: "DAI has been sent to your wallet",
      });
    } catch (err: any) {
      const msg = err?.shortMessage || err?.message || "Transaction failed";
      toast.error("Claim failed", { description: msg });
    }
  };

  // Live contracts charge 1000 bps; until the read returns, show that rather than zero.
  const penaltyBpsOrDefault = stats.penaltyBps ?? 1000n;
  const penaltyPct = (Number(penaltyBpsOrDefault) / 100).toFixed(0);
  const unstakeAmountWei = isValidAmount(unstakeAmount) ? parseUnits(unstakeAmount, 18) : 0n;
  const lockedPenaltyHero = formatHero(earlyExitPenalty(unstakeAmountWei || (user.stakedAmount ?? 0n), penaltyBpsOrDefault));
  const hasStake = Boolean(user.stakedAmount && user.stakedAmount > 0n);
  const hasPendingRewards = Boolean(user.pendingRewards && user.pendingRewards > 0n);
  const isAnyTxPending = actions.isApproving || actions.isStaking || actions.isUnstaking || actions.isClaiming || actions.isEmergencyWithdrawing || actions.isConfirming;

  const heroUsd = book[`${activeChainId}:HERO`]?.usd;
  const staked = num(user.stakedAmount) ?? 0;
  const pool = num(stats.rewardPoolBalance);
  const rate = stats.totalStaked === undefined || stats.rewardRate === undefined
    ? undefined
    : stakeRate({ daiPerSecond: num(stats.rewardRate)!, daiScheduled: num(stats.scheduledRewardsRemaining)!, heroStaked: num(stats.totalStaked)!, heroUsd });
  const share = (whole: bigint | undefined, set: (v: string) => void) => (percent: number) => {
    if (whole) set(formatUnits((whole * BigInt(percent)) / 100n, 18));
  };
  const lockDays = Number(stats.lockPeriodSeconds ?? 0n) / 86_400;
  const lock = stats.lockPeriodSeconds === undefined ? "Not read yet" : lockDays >= 1 ? `${Math.round(lockDays)} days` : formatLockPeriod(stats.lockPeriodSeconds);
  const busy = actions.isApproving ? "Step 1 of 2: approve HERO in your wallet" : actions.isStaking ? "Confirm the stake in your wallet" : actions.isUnstaking ? "Confirm the unstake in your wallet"
    : actions.isClaiming ? "Confirm the DAI claim in your wallet" : actions.isEmergencyWithdrawing ? "Confirm the withdrawal in your wallet" : null;

  return (
    <div className="mcp">
      <header>
        <div>
          <h1>Stake HERO, earn DAI</h1>
          <p>Lock HERO in the {chainName(activeChainId)} staking contract and it pays you DAI, a coin built to track the dollar. Switch networks at the top to see the other one.</p>
        </div>
        {!isValidChainId(chainId) && isConnected && (
          <button type="button" className="act ghost" onClick={() => switchChain?.({ chainId: 8453 })}>Switch to Base</button>
        )}
      </header>

      {/* SECURITY (row 216): new stakes paused, visible to everyone, connected or not */}
      {newStakesPaused && (
        <div role="alert" data-testid="stake-paused-banner" className="note">
          <b className="warned">{t(STAKE_PAUSED_MESSAGE)}</b>
          <p>{t(STAKE_PAUSED_DETAIL)}</p>
        </div>
      )}
      {stats.isPaused && (
        <div className="note">
          <b className="warned">The reward pool is paused</b>
          {/* SECURITY (row 216): never tell anyone to send funds to the staking owner or treasury. Both are unverified. */}
          <p>The contract isn’t taking new stakes or paying claims right now. Withdrawing your HERO still works. Don’t send funds to any wallet shown on this page.</p>
        </div>
      )}

      <div className="two">
        {!isConnected ? (
          <section className="pane key empty">
            <h2 className="!text-5xl">See your stake</h2>
            <p>Connect the wallet you staked with to see your HERO, the DAI it has earned, and when your lock ends. Connecting only lets this page read your address.</p>
            <WalletButton />
          </section>
        ) : (
          <section className="pane key" aria-live="polite">
            <div className="split-h">
              <h2>Your stake</h2>
              {hasStake && <span className="tag">{!user.lockStatusKnown ? "Checking your lock" : user.isUnlocked ? "Unlocked" : "Locked"}</span>}
            </div>
            {user.stakedAmount === undefined ? (
              <p className="dim">Reading the staking contract…</p>
            ) : (
              <div className="trio pb-5">
                <div>
                  <span className="dim">HERO staked</span>
                  <p className="big-n">{qty(staked)}</p>
                  <span className="hint">{heroUsd ? `Worth ${usd(staked * heroUsd)}` : "No price right now"}</span>
                </div>
                <div>
                  <span className="dim">DAI owed to you</span>
                  <p className="big-n">{formatDai(user.pendingRewards)}</p>
                  <span className="hint">{pool === undefined ? "Checking the reward pool" : pool >= (num(user.pendingRewards) ?? 0) ? "The pool can cover this" : "More than the pool holds"}</span>
                </div>
                {hasStake && !user.isUnlocked && countdown.remaining > 0 && (
                  <div>
                    <span className="dim">Lock ends in</span>
                    <p className="big-n">{countdown.days > 0 && `${countdown.days}d `}{String(countdown.hours).padStart(2, "0")}:{String(countdown.minutes).padStart(2, "0")}:{String(countdown.seconds).padStart(2, "0")}</p>
                    <span className="hint">Then you can take out part of it</span>
                  </div>
                )}
              </div>
            )}

            <Choice label="What do you want to do?" value={activeTab} onChange={setActiveTab} options={[["stake", "Add HERO"], ["unstake", "Take HERO out"], ["rewards", "Collect DAI"]]} />

            {activeTab === "stake" && (
              <div className="stack-s pt-4">
                <AmountField id="stake-in" label="Add to your stake" unit="HERO" value={stakeAmount} onChange={setStakeAmount} note={`Balance ${formatHero(user.heroBalance)}`} disabled={newStakesPaused || isAnyTxPending || stats.isPaused} onShare={share(user.heroBalance, setStakeAmount)} />
                {newStakesPaused && (
                  <p role="alert" data-testid="stake-paused-notice" className="why">{t(STAKE_PAUSED_MESSAGE)}. {t(STAKE_PAUSED_DETAIL)}</p>
                )}
                <button type="button" className="act big" onClick={handleStake} disabled={newStakesPaused || isAnyTxPending || stats.isPaused || !stakeAmount}>
                  {newStakesPaused ? t(STAKE_PAUSED_MESSAGE) : "Stake HERO"}
                </button>
                <p className="hint">Your HERO stays locked{lockDays >= 1 ? ` for ${lock}` : ""}. Leaving before that with a plain unstake costs {penaltyPct}%.</p>
              </div>
            )}

            {activeTab === "unstake" && (
              <div className="stack-s pt-4">
                {/* Penalty-free exit: claimReward() then emergencyWithdraw(). Works locked or not. */}
                {hasStake && (
                  <>
                    <button type="button" data-testid="penalty-free-exit" className={user.isUnlocked ? "act ghost" : "act big"} onClick={() => void runPenaltyFreeExit(false)} disabled={isAnyTxPending}>
                      Withdraw without penalty
                    </button>
                    <p className="hint">Two steps in your wallet: it collects your DAI first, then sends back everything you staked.</p>
                  </>
                )}
                <AmountField id="stake-out" label="Or take out part of it" unit="HERO" value={unstakeAmount} onChange={setUnstakeAmount} note={`Staked ${formatHero(user.stakedAmount)}`} disabled={isAnyTxPending || !hasStake} onShare={share(user.stakedAmount, setUnstakeAmount)} />
                {!user.isUnlocked && hasStake && (
                  <p data-testid="early-exit-penalty-warning" className="why">
                    {user.lockStatusKnown
                      ? <>Still locked. A plain unstake now would pay {penaltyPct}% ({lockedPenaltyHero} HERO) to the staking treasury, so this button is off. The button above gets all of it back.</>
                      : <>Checking your lock with the contract. This button stays off until it answers.</>}
                  </p>
                )}
                <button type="button" className={user.isUnlocked ? "act big" : "act"} onClick={handleUnstake} disabled={isAnyTxPending || !hasStake || !unstakeAmount || !user.isUnlocked}>
                  {!hasStake ? "Nothing staked here" : user.isUnlocked ? "Unstake HERO" : "Unstake opens when the lock ends"}
                </button>
              </div>
            )}

            {activeTab === "rewards" && (
              <div className="stack-s pt-4">
                <button type="button" className="act big" onClick={handleClaim} disabled={isAnyTxPending || !hasPendingRewards || stats.isPaused}>
                  {hasPendingRewards ? `Collect ${formatDai(user.pendingRewards)} DAI` : "No DAI to collect yet"}
                </button>
                <p className="hint">Collect whenever you like. It doesn’t touch your stake.</p>
              </div>
            )}

            {(busy || actions.isConfirming) && <p role="status" className="pt-4 font-semibold">{actions.isConfirming ? `Sent. Waiting for ${chainName(activeChainId)} to confirm it…` : busy}</p>}
            {actions.isSuccess && !isAnyTxPending && actions.hash && (
              <p role="status" className="pt-4">Done. <Out href={getExplorerTxUrl(activeChainId, actions.hash)}>See the receipt</Out></p>
            )}
          </section>
        )}

        <div className="stack">
          <section className="pane">
            <h2>What it pays</h2>
            {rate === undefined ? <p className="dim">Reading the contract…</p> : rate.daiPerHero === 0 ? (
              <>
                <p className="say2">No DAI is being paid out right now.</p>
                <p className="hint pt-2">{(num(stats.totalStaked) ?? 0) === 0 ? "Nothing is staked on this network." : "The last reward period has ended. Anything you earned before that is still owed to you."}</p>
              </>
            ) : (
              <>
                <p className="say2">100,000 HERO earns about {usd(rate.daiPerHero * 100_000)} in DAI a year.</p>
                <p className="hint pt-2">{rate.yearly === null ? "There’s no HERO price right now, so we can’t turn that into a percentage." : `That’s ${pct(rate.yearly * 100)} of what the HERO is worth today.`} It drops as more people stake, and it stops when the reward pool runs out.</p>
              </>
            )}
            <dl className="facts">
              <div><dt>Staked by everyone</dt><dd>{stats.totalStaked === undefined ? "Not read yet" : `${qty(num(stats.totalStaked)!)} HERO`}</dd></div>
              <div><dt>DAI in the pool</dt><dd>{pool === undefined ? "Not read yet" : `${qty(pool)} DAI`}</dd></div>
              <div><dt>Lock</dt><dd>{lock}</dd></div>
              <div><dt>Leaving early, plain unstake</dt><dd>{penaltyPct}% of what you take out</dd></div>
              <div><dt>Leaving early, full withdrawal</dt><dd>No penalty</dd></div>
            </dl>
          </section>
          <section className="pane">
            <h2>Check it yourself</h2>
            <ul className="rows">
              <li><span>Staking contract<small>{shortAddress(stakingCA)}</small></span><Out href={getExplorerAddressUrl(activeChainId, stakingCA)}>Open</Out></li>
              <li><span>HERO token<small>{shortAddress(heroCA)}</small></span><Out href={getExplorerTokenUrl(activeChainId, heroCA)}>Open</Out></li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
