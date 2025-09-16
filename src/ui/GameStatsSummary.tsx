import { Target, Flame, Coins as CoinsIcon } from 'lucide-react-native';
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

import { useTheme } from '@/src/providers/ThemeProvider';
import { Card } from '@/src/ui/Card';
import { Progress } from '@/src/ui/Progress';
import { PickStats } from '@/src/utils/pickStats';

interface GameStatsSummaryProps {
  stats: PickStats;
}

interface StatBlockProps {
  label: string;
  value: string;
  valueColor?: string;
}

const StatBlock: React.FC<StatBlockProps> = ({ label, value, valueColor }) => {
  const theme = useTheme();

  return (
    <View style={styles.statBlock}>
      <Text style={[styles.statLabel, theme.typography.caption]}>{label}</Text>
      <Text
        style={[theme.typography.h2, styles.statValue, valueColor ? { color: valueColor } : null]}
      >
        {value}
      </Text>
    </View>
  );
};

export const GameStatsSummary: React.FC<GameStatsSummaryProps> = ({ stats }) => {
  const theme = useTheme();
  const accuracyPercent = Math.round(stats.accuracy * 100);
  const netColor = stats.netCoins >= 0 ? theme.colors.success : theme.colors.error;
  const coinsWonDisplay = stats.coinsWon > 0 ? `+${stats.coinsWon.toLocaleString()}` : '0';
  const coinsLostDisplay = stats.coinsLost > 0 ? `-${stats.coinsLost.toLocaleString()}` : '0';
  const netDisplay =
    stats.netCoins === 0
      ? '0'
      : `${stats.netCoins >= 0 ? '+' : ''}${stats.netCoins.toLocaleString()}`;
  const averageWagerDisplay = stats.averageWager > 0 ? stats.averageWager.toFixed(0) : '—';

  return (
    <View style={styles.container}>
      <Card style={styles.card}>
        <View style={styles.cardHeader}>
          <Target size={18} color={theme.colors.brand} />
          <Text style={[styles.cardTitle, theme.typography.h2]}>Performance</Text>
        </View>
        <View style={styles.grid}>
          <StatBlock label="Total Picks" value={stats.total.toString()} />
          <StatBlock label="Resolved" value={stats.resolved.toString()} />
          <StatBlock label="Pending" value={stats.pending.toString()} />
          <StatBlock
            label="Accuracy"
            value={`${accuracyPercent}%`}
            valueColor={theme.colors.brand}
          />
        </View>
        <View style={styles.progressWrapper}>
          <View style={styles.progressHeader}>
            <Text style={[styles.progressLabel, theme.typography.caption]}>Win Rate</Text>
            <Text style={[styles.progressValue, theme.typography.caption]}>{accuracyPercent}%</Text>
          </View>
          <Progress value={accuracyPercent} />
        </View>
      </Card>

      <Card style={styles.card}>
        <View style={styles.cardHeader}>
          <Flame size={18} color={theme.colors.warning} />
          <Text style={[styles.cardTitle, theme.typography.h2]}>Momentum</Text>
        </View>
        <View style={styles.grid}>
          <StatBlock
            label="Current Streak"
            value={`${stats.currentWinStreak}`}
            valueColor={theme.colors.brand}
          />
          <StatBlock
            label="Best Streak"
            value={`${stats.longestWinStreak}`}
            valueColor={theme.colors.success}
          />
          <StatBlock label="Wins" value={stats.wins.toString()} />
          <StatBlock label="Losses" value={stats.losses.toString()} />
        </View>
      </Card>

      <Card style={styles.card}>
        <View style={styles.cardHeader}>
          <CoinsIcon size={18} color={theme.colors.coin} />
          <Text style={[styles.cardTitle, theme.typography.h2]}>Coin Flow</Text>
        </View>
        <View style={styles.grid}>
          <StatBlock label="Coins Won" value={coinsWonDisplay} valueColor={theme.colors.success} />
          <StatBlock label="Coins Lost" value={coinsLostDisplay} valueColor={theme.colors.error} />
          <StatBlock label="Net Coins" value={netDisplay} valueColor={netColor} />
          <StatBlock label="Avg. Wager" value={averageWagerDisplay} />
        </View>
      </Card>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 16,
    marginBottom: 16,
  },
  card: {
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    flex: 1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statBlock: {
    flexBasis: '45%',
  },
  statLabel: {
    marginBottom: 2,
    textTransform: 'uppercase',
  },
  statValue: {
    fontSize: 22,
  },
  progressWrapper: {
    gap: 8,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  progressValue: {
    fontWeight: '700',
  },
});
