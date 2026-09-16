import React, { useState, useEffect } from 'react';
import { ScrollView, StyleSheet, View, Text, AppState } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { useTheme } from '@/src/providers/ThemeProvider';
import { Card } from '@/src/ui/Card';
import { LiveGameHeaderCard } from '@/src/ui/LiveGameHeaderCard';
import { CountdownCard } from '@/src/ui/CountdownCard';
import { SegmentedTabs } from '@/src/ui/SegmentedTabs';
import { ResultCard } from '@/src/ui/ResultCard';
import { Button } from '@/src/ui/Button';
import { useStore } from '@/src/state/store';
import { useMockRunner } from '@/src/mock/mockRunner';
import { mockQuestions } from '@/src/mock/data';
import { useGameTiming } from '@/src/hooks/useGameTiming';
import { useQuestionModalController } from '@/src/hooks/useQuestionModalController';
import { DURATIONS } from '@/src/config/durations';
import { DebugHud } from '@/src/ui/DebugHud';
import { useRef, useCallback } from 'react';
import { useToast } from '@/src/ui/Toast';

export default function LiveScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { currentGameId, games, questionsByGame, picksByGame, setQuestions } = useStore();
  const [activeTab, setActiveTab] = useState('picks');
  const {
    gameCountdown,
    isActiveInGame,
    secondsLeft,
    phase,
    questionVersion,
    activeQuestionId,
    canPick
  } = useGameTiming();
  
  const { showToast } = useToast();

  // Import the DURATIONS for reference
  const { NEW_QUESTION_INTERVAL } = DURATIONS;

  // Ref to prevent multiple navigations
  const isNavigatingRef = useRef(false);
  // Ref to track the last question version we've seen
  const lastQuestionVersionRef = useRef(questionVersion);

  useMockRunner();

  const currentGame = games.find((g) => g.id === currentGameId);
  const questions = questionsByGame[currentGameId || ''] || [];
  const picks = picksByGame[currentGameId || ''] || [];

  // Initialize mock questions when first joining a game
  useEffect(() => {
    if (currentGameId && questions.length === 0) {
      setQuestions(currentGameId, mockQuestions.filter((q) => q.gameId === currentGameId));
    }
  }, [currentGameId, questions.length, setQuestions]);

    // Open modal function
  const openModal = useCallback((questionId: string) => {
    // Prevent navigation if already navigating
    if (isNavigatingRef.current) return;

    // Log question state for debugging
    const questionToOpen = questions.find(q => q.id === questionId);
    console.log('Opening question modal:', { 
      questionId,
      status: questionToOpen?.status,
      phase,
      canPick: canPick()
    });

    // Set navigating flag
    isNavigatingRef.current = true;

    // Navigate to question
    router.push({
      pathname: '/(modals)/question',
      params: { questionId },
    });

    // Reset navigation flag after a delay
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 1000);
  }, [router]);

  // Close modal function
  const closeModal = useCallback(() => {
    try {
      // Try to go back if possible
      router.back();
    } catch (error) {
      console.log('Could not go back, may not be in a modal', error);
      // If we can't go back, ensure we're on the live tab
      router.push('/(tabs)/live');
    }
  }, [router]);

  // Set up the question modal controller
  const { markSubmitted } = useQuestionModalController(
    openModal, 
    closeModal,
    (message) => showToast(message, 'info')
  );

  // Track app state for background/foreground transitions
  const appStateRef = useRef(AppState.currentState);
  const wasAwayRef = useRef(false);
  // Reference to track the last question ID we've seen
  const lastQuestionIdRef = useRef<string | null>(null);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (appStateRef.current.match(/inactive|background/) && nextAppState === 'active') {
        // App has come to the foreground
        wasAwayRef.current = true;
      }
      appStateRef.current = nextAppState;
    });

    return () => {
      subscription.remove();
    };
  }, []);

  // Handle manual question navigation via button
  const handleAnswerQuestion = () => {
    if (!activeQuestionId) {
      console.log('Cannot answer: No active question');
      return;
    }
    
    // Log detailed state for debugging
    console.log('Answer Live Question button pressed:', {
      activeQuestionId,
      canPick: canPick(),
      phase,
      secondsLeft
    });
    
    // Always allow the button to open the modal, we'll handle locking inside the modal
    // This ensures users can at least see the question even if it's locked
    const questionExists = questions.some(q => q.id === activeQuestionId);
    if (!questionExists) {
      console.error(`Question ${activeQuestionId} not found in store`);
      return;
    }
    
    openModal(activeQuestionId);
  };

  // Show question when returning to the screen, but only once
  useFocusEffect(
    useCallback(() => {
      if (!activeQuestionId || !canPick()) return;

      // Only navigate if we're coming back to the app AND it's a new question
      if (wasAwayRef.current && lastQuestionIdRef.current !== activeQuestionId) {
        const timer = setTimeout(() => {
          openModal(activeQuestionId);
          wasAwayRef.current = false;
        }, 300);
        return () => clearTimeout(timer);
      }
    }, [activeQuestionId, canPick, openModal])
  ); if (!currentGame) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
        <View style={styles.emptyState}>
          <Text style={theme.typography.h2}>Welcome to Five!</Text>
          <Text style={[theme.typography.body, { textAlign: 'center', marginTop: 8, marginBottom: 16 }]}>
            Join a game to see live questions and start making predictions.
          </Text>
          <Button
            variant="primary"
            onPress={() => router.push('/(tabs)/games')}
            style={{ marginTop: 8 }}
          >
            <Text>Browse Available Games</Text>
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
      {/* Debug HUD - only visible in development */}
      <DebugHud />

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Live Game Header */}
        <LiveGameHeaderCard game={currentGame} />

        {/* Countdown - only show when user is in an active live game */}
        {isActiveInGame && (
          <View style={styles.countdownContainer}>
            <CountdownCard
              secondsRemaining={gameCountdown}
              totalSeconds={30} // Default to 30 seconds - this matches our dev config
            />
          </View>
        )}

        {/* Answer Button - Only show when there's an active question and the game is active */}
        {activeQuestionId && isActiveInGame && (
          <View style={styles.answerContainer}>
            <Button
              variant="primary"
              onPress={handleAnswerQuestion}
              testID="answer-live-question-button"
            >
              <Text>Answer Live Question</Text>
            </Button>
          </View>
        )}

        {/* Game joined but waiting for questions or question not pickable */}
        {isActiveInGame && (!activeQuestionId || !canPick()) && (
          <View style={styles.answerContainer}>
            <Card style={styles.infoCard}>
              <Text style={[theme.typography.body, { textAlign: 'center' }]}>
                Waiting for the next question...
              </Text>
              <Text style={[theme.typography.caption, { textAlign: 'center', marginTop: 4, color: theme.colors.textSecondary }]}>
                {gameCountdown > 0 
                  ? `Next question in approximately ${gameCountdown} seconds` 
                  : 'Questions appear during key moments in the game'}
              </Text>
            </Card>
          </View>
        )}

        {/* Inactive game but has joined */}
        {currentGame && currentGame.status !== 'live' && (
          <View style={styles.answerContainer}>
            <Card style={styles.infoCard}>
              <Text style={[theme.typography.body, { textAlign: 'center' }]}>
                {currentGame.status === 'upcoming' ? 'Game has not started yet' : 'Game has ended'}
              </Text>
              <Text style={[theme.typography.caption, { textAlign: 'center', marginTop: 4, color: theme.colors.textSecondary }]}>
                {currentGame.status === 'upcoming' ? 'Check back when the game goes live' : 'Check your results below'}
              </Text>
            </Card>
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
                // Only show questions that the user has picked
                if (!pick) return null;

                return (
                  <ResultCard
                    key={question.id}
                    state={
                      question.status === 'resolved'
                        ? pick.outcome === 'win'
                          ? 'correct'
                          : 'incorrect'
                        : 'pending'
                    }
                    question={question.prompt}
                    yourPick={
                      pick
                        ? question.options.find((o) => o.id === pick.optionId)?.label
                        : undefined
                    }
                    correctAnswer={
                      question.correctOptionId
                        ? question.options.find((o) => o.id === question.correctOptionId)
                          ?.label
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
            <Card style={styles.emptyCard}>
              <Text style={theme.typography.body}>Game statistics coming soon</Text>
            </Card>
          )}

          {activeTab === 'ranks' && (
            <Card style={styles.emptyCard}>
              <Text style={theme.typography.body}>Leaderboard coming soon</Text>
            </Card>
          )}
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
  pulsingButton: {
    // This would be used with an animation in a real implementation
    shadowOpacity: 0.5,
    shadowRadius: 5,
    elevation: 5,
  },
  infoCard: {
    padding: 16,
    alignItems: 'center',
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
});