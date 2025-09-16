import { useRouter } from 'expo-router';
import React, { useState, useEffect, useMemo } from 'react';
import { ScrollView, StyleSheet, View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { mockQuestions, mockLeaderboard } from '@/src/mock/data';
import { useMockRunner } from '@/src/mock/mockRunner';
import { useTheme } from '@/src/providers/ThemeProvider';
import { useStore } from '@/src/state/store';
import { Button } from '@/src/ui/Button';
import { Card } from '@/src/ui/Card';
import { CountdownCard } from '@/src/ui/CountdownCard';
import { GameStatsSummary } from '@/src/ui/GameStatsSummary';
import { LeaderboardList } from '@/src/ui/LeaderboardList';
import { LiveGameHeaderCard } from '@/src/ui/LiveGameHeaderCard';
import { ResultCard } from '@/src/ui/ResultCard';
import { SegmentedTabs } from '@/src/ui/SegmentedTabs';
import { computePickStats } from '@/src/utils/pickStats';

export default function LiveScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { currentGameId, games, questionsByGame, picksByGame, setQuestions } = useStore();
  const [activeTab, setActiveTab] = useState('picks');
  const [countdown, setCountdown] = useState(20);

  useMockRunner();

  const currentGame = games.find((g) => g.id === currentGameId);
  const questions = questionsByGame[currentGameId ?? ''] ?? [];
  const picks = picksByGame[currentGameId ?? ''] ?? [];
  const stats = useMemo(() => computePickStats(picks), [picks]);
  const recentResolved = stats.recentResolved;

  useEffect(() => {
    if (currentGameId && questions.length === 0) {
      setQuestions(
        currentGameId,
        mockQuestions.filter((q) => q.gameId === currentGameId)
      );
    }
  }, [currentGameId, questions.length, setQuestions]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 30));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const openQuestion = questions.find((q) => q.status === 'open');

  const handleAnswerQuestion = () => {
    if (openQuestion) {
      router.push({
        pathname: '/(modals)/question',
        params: { questionId: openQuestion.id },
      });
    }
  };

  if (!currentGame) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
        <View style={styles.emptyState}>
          <Text style={theme.typography.h2}>No game selected</Text>
          <Button
            variant="primary"
            onPress={() => router.push('/(tabs)/games')}
            style={{ marginTop: 16 }}
          >
            <Text>Browse Games</Text>
          </Button>
        </View>
      </SafeAreaView>
    );
  }

  const tabs = [
    { key: 'picks', label: 'Picks' },
    { key: 'stats', label: 'Stats' },
    { key: 'ranks', label: 'Ranks' },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Live Game Header */}
        <LiveGameHeaderCard game={currentGame} />

        {/* Countdown */}
        <View style={styles.countdownContainer}>
          <CountdownCard secondsRemaining={countdown} totalSeconds={30} />
        </View>

        {/* Answer Button */}
        {openQuestion && (
          <View style={styles.answerContainer}>
            <Button variant="primary" onPress={handleAnswerQuestion}>
              <Text>Answer Live Question</Text>
            </Button>
          </View>
        )}

        {/* Tabs */}
        <View style={styles.tabsContainer}>
          <SegmentedTabs tabs={tabs} activeKey={activeTab} onTabPress={setActiveTab} />
        </View>

        {/* Content */}
        <View style={styles.content}>
          {activeTab === 'picks' && (
            <>
              {questions.map((question) => {
                const pick = picks.find((p) => p.questionId === question.id);
                if (!pick && question.status !== 'resolved') return null;

                return (
                  <ResultCard
                    key={question.id}
                    state={
                      question.status === 'resolved'
                        ? pick?.outcome === 'win'
                          ? 'correct'
                          : 'incorrect'
                        : 'pending'
                    }
                    question={question.prompt}
                    yourPick={
                      pick ? question.options.find((o) => o.id === pick.optionId)?.label : undefined
                    }
                    correctAnswer={
                      question.correctOptionId
                        ? question.options.find((o) => o.id === question.correctOptionId)?.label
                        : undefined
                    }
                    coinDelta={pick?.coinDelta}
                    wager={pick?.wager}
                    timestamp={pick?.timestamp}
                  />
                );
              })}
              {picks.length === 0 && (
                <Card style={styles.emptyCard}>
                  <Text style={[theme.typography.body, { textAlign: 'center' }]}>
                    No picks yet. Answer questions to start playing!
                  </Text>
                </Card>
              )}
            </>
          )}

          {activeTab === 'stats' && (
            <>
              <GameStatsSummary stats={stats} />
              <Card style={styles.recentCard}>
                <Text style={[styles.sectionTitle, theme.typography.h2]}>Recent Picks</Text>
                {recentResolved.length > 0 ? (
                  recentResolved.map((pick) => {
                    const question = questions.find((q) => q.id === pick.questionId);
                    const selectedOption = question?.options.find(
                      (option) => option.id === pick.optionId
                    );
                    const statusColor =
                      pick.outcome === 'win' ? theme.colors.success : theme.colors.error;
                    const coinDeltaDisplay =
                      typeof pick.coinDelta === 'number'
                        ? `${pick.coinDelta > 0 ? '+' : ''}${pick.coinDelta.toLocaleString()}`
                        : '—';
                    const minutesAgo = Math.max(
                      0,
                      Math.round((Date.now() - pick.timestamp) / 60000)
                    );
                    const timeLabel = minutesAgo === 0 ? 'Just now' : `${minutesAgo}m ago`;

                    return (
                      <View
                        key={pick.id}
                        style={[styles.recentRow, { borderColor: theme.colors.border }]}
                      >
                        <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
                        <View style={styles.recentDetails}>
                          <Text
                            style={[styles.recentQuestion, theme.typography.body]}
                            numberOfLines={2}
                          >
                            {question?.prompt ?? 'Live question'}
                          </Text>
                          <Text style={[styles.recentMeta, theme.typography.caption]}>
                            You picked {selectedOption?.label ?? '—'} • {timeLabel}
                          </Text>
                        </View>
                        <Text style={[styles.recentDelta, { color: statusColor }]}>
                          {coinDeltaDisplay}
                        </Text>
                      </View>
                    );
                  })
                ) : (
                  <Text style={[styles.recentEmpty, theme.typography.body]}>
                    No resolved picks yet. Keep playing to build your streak!
                  </Text>
                )}
              </Card>
            </>
          )}

          {activeTab === 'ranks' && <LeaderboardList entries={mockLeaderboard} />}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  countdownContainer: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  answerContainer: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  tabsContainer: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  emptyCard: {
    marginBottom: 12,
  },
  recentCard: {
    gap: 12,
    marginBottom: 24,
  },
  sectionTitle: {
    marginBottom: 4,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 12,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  recentDetails: {
    flex: 1,
    gap: 4,
  },
  recentQuestion: {
    fontWeight: '600',
  },
  recentMeta: {
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  recentDelta: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  recentEmpty: {
    textAlign: 'center',
    paddingVertical: 12,
  },
});
