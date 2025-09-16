import { Pick } from '@/src/types';

export interface PickStats {
  total: number;
  resolved: number;
  pending: number;
  wins: number;
  losses: number;
  accuracy: number; // 0-1 range
  averageWager: number;
  coinsWon: number;
  coinsLost: number;
  netCoins: number;
  currentWinStreak: number;
  longestWinStreak: number;
  recentResolved: Pick[];
}

export const computePickStats = (picks: Pick[]): PickStats => {
  if (picks.length === 0) {
    return {
      total: 0,
      resolved: 0,
      pending: 0,
      wins: 0,
      losses: 0,
      accuracy: 0,
      averageWager: 0,
      coinsWon: 0,
      coinsLost: 0,
      netCoins: 0,
      currentWinStreak: 0,
      longestWinStreak: 0,
      recentResolved: [],
    };
  }

  const resolvedPicks = picks.filter((pick) => pick.outcome);
  const wins = resolvedPicks.filter((pick) => pick.outcome === 'win').length;
  const losses = resolvedPicks.filter((pick) => pick.outcome === 'loss').length;
  const totalResolved = resolvedPicks.length;

  let coinsWon = 0;
  let coinsLost = 0;
  let netCoins = 0;

  resolvedPicks.forEach((pick) => {
    if (typeof pick.coinDelta !== 'number') {
      return;
    }

    netCoins += pick.coinDelta;
    if (pick.coinDelta > 0) {
      coinsWon += pick.coinDelta;
    } else if (pick.coinDelta < 0) {
      coinsLost += Math.abs(pick.coinDelta);
    }
  });

  const totalWagered = picks.reduce((sum, pick) => sum + pick.wager, 0);
  const accuracy = totalResolved > 0 ? wins / totalResolved : 0;

  const chronological = [...resolvedPicks].sort((a, b) => a.timestamp - b.timestamp);
  let currentStreak = 0;
  let longestStreak = 0;

  chronological.forEach((pick) => {
    if (pick.outcome === 'win') {
      currentStreak += 1;
      longestStreak = Math.max(longestStreak, currentStreak);
    } else {
      currentStreak = 0;
    }
  });

  const recentResolved = [...resolvedPicks].sort((a, b) => b.timestamp - a.timestamp).slice(0, 3);

  return {
    total: picks.length,
    resolved: totalResolved,
    pending: picks.length - totalResolved,
    wins,
    losses,
    accuracy,
    averageWager: picks.length > 0 ? totalWagered / picks.length : 0,
    coinsWon,
    coinsLost,
    netCoins,
    currentWinStreak: currentStreak,
    longestWinStreak: longestStreak,
    recentResolved,
  };
};
