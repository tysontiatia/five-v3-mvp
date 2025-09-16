import { TrendingUp } from 'lucide-react-native';
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

import { useTheme } from '@/src/providers/ThemeProvider';
import { LeaderboardEntry } from '@/src/types';
import { Badge } from '@/src/ui/Badge';
import { Card } from '@/src/ui/Card';

interface LeaderboardListProps {
  entries: LeaderboardEntry[];
}

const getInitials = (name: string) => {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

export const LeaderboardList: React.FC<LeaderboardListProps> = ({ entries }) => {
  const theme = useTheme();

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <TrendingUp size={18} color={theme.colors.brand} />
        <Text style={[styles.title, theme.typography.h2]}>Live Leaderboard</Text>
      </View>

      {entries.map((entry) => {
        const changeColor =
          entry.change === 0
            ? theme.colors.textMuted
            : entry.change > 0
              ? theme.colors.success
              : theme.colors.error;
        const formattedChange =
          entry.change === 0
            ? '—'
            : `${entry.change > 0 ? '+' : ''}${entry.change.toLocaleString()}`;

        return (
          <View
            key={entry.id}
            style={[
              styles.row,
              { borderColor: theme.colors.border },
              entry.isYou ? { backgroundColor: theme.colors.brandTint } : null,
            ]}
          >
            <Text style={[styles.rank, theme.typography.h2]}>#{entry.rank}</Text>
            <View
              style={[
                styles.avatar,
                {
                  backgroundColor: entry.accentColor ?? theme.colors.brandTint,
                },
              ]}
            >
              <Text style={[styles.avatarText, theme.typography.body]}>
                {getInitials(entry.username)}
              </Text>
            </View>
            <View style={styles.info}>
              <Text style={[styles.username, theme.typography.body]}>{entry.username}</Text>
              <View style={styles.metaRow}>
                <Text style={[styles.metaText, theme.typography.caption]}>
                  {entry.streak}-win streak
                </Text>
                {entry.isYou && <Badge type="info" label="You" />}
              </View>
            </View>
            <View style={styles.totals}>
              <Text style={[styles.coins, theme.typography.h2]}>
                {entry.coins.toLocaleString()}
              </Text>
              <Text style={[styles.change, { color: changeColor }]}>{formattedChange}</Text>
            </View>
          </View>
        );
      })}
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    gap: 16,
    marginBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 12,
  },
  rank: {
    width: 36,
    textAlign: 'center',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontWeight: '700',
    color: '#fff',
  },
  info: {
    flex: 1,
    gap: 4,
  },
  username: {
    fontWeight: '600',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metaText: {
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  totals: {
    alignItems: 'flex-end',
    gap: 4,
  },
  coins: {
    fontSize: 18,
  },
  change: {
    fontSize: 12,
    fontWeight: '600',
  },
});
