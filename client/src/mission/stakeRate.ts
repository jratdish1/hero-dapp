/** What staking HERO really pays, in dollars per dollar staked. */
export interface StakeRate {
  /** DAI a year for each HERO staked, at today's rate. */
  daiPerHero: number;
  /** 0.12 means 12% a year. null when HERO has no price right now. */
  yearly: number | null;
}

/**
 * The contract pays `daiPerSecond` until its reward period ends, split across everyone staked.
 * After that it pays nothing, whatever its rate still says.
 */
export function stakeRate({ daiPerSecond, daiScheduled, heroStaked, heroUsd }: { daiPerSecond: number; daiScheduled: number; heroStaked: number; heroUsd?: number }): StakeRate {
  if (!(daiScheduled > 0) || !(heroStaked > 0) || !(daiPerSecond > 0)) return { daiPerHero: 0, yearly: 0 };
  const daiPerHero = (daiPerSecond * 31_536_000) / heroStaked;
  return { daiPerHero, yearly: heroUsd ? daiPerHero / heroUsd : null };
}
