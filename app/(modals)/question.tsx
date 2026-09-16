import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useTheme } from '@/src/providers/ThemeProvider';
import { Button } from '@/src/ui/Button';
import { Card } from '@/src/ui/Card';
import { useStore } from '@/src/state/store';
import { useGameTiming } from '@/src/hooks/useGameTiming';
import { useQuestionModalController } from '@/src/hooks/useQuestionModalController';
import { X, Timer, CheckCircle, XCircle, Clock } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { trackPickSubmitted } from '@/src/lib/metrics';

export default function QuestionModal() {
  const theme = useTheme();
  const router = useRouter();
  const { questionId } = useLocalSearchParams<{ questionId: string }>();
  const { questionsByGame, currentGameId, submitPick, coins } = useStore();
  const { phase, answerCountdown, startAnswering, canPick, isWithinPickWindow } = useGameTiming();
  
  // Get the markSubmitted function from the controller
  // Default no-op functions will be used since we don't need to control the modal from here
  const { markSubmitted } = useQuestionModalController();

  // Local state
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [selectedWager, setSelectedWager] = useState(25);
  const [showTooLateMessage, setShowTooLateMessage] = useState(false);
  const [pickSubmitted, setPickSubmitted] = useState(false);

  // Get the question and determine whether it's locked or resolved
  const questions = questionsByGame[currentGameId || ''] || [];
  const question = questions.find((q) => q.id === questionId);
  
  // IMPORTANT: Trust the game timing system first and question status second
  // This helps solve race conditions between phase transitions and question status updates
  
  // Use phase directly instead of canPick() to determine if question is locked
  const isLocked = phase !== 'QuestionOpen';
  const isResolved = question?.status === 'resolved';
  
  // Always log our decision so we can debug
  console.log(`Question locking decision:`, {
    questionId,
    phase,
    isLocked,
    canPickResult: canPick(),
    questionStatus: question?.status
  });

  // Determine if the pick was correct (if resolved)
  const pick = question && question.status === 'resolved'
    ? question.options.find(o => o.id === selectedOption)?.id === question.correctOptionId
    : null;

  // Start the countdown when the modal opens
  useEffect(() => {
    if (question?.status === 'open') {
      startAnswering();
    }
    
    // Debug information to help diagnose issues
    console.log('Question Modal State:', {
      phase,
      canPick: canPick(),
      isWithinPickWindow: isWithinPickWindow(),
      questionStatus: question?.status,
      answerCountdown,
    });

    // Force state refresh if we're in an inconsistent state
    if (phase === 'QuestionOpen' && !canPick()) {
      console.warn('Detected inconsistent state: phase is QuestionOpen but canPick() is false');
      // Force refresh canPick after a short delay
      setTimeout(() => {
        console.log('Rechecking canPick():', canPick());
      }, 100);
    }
  }, [question, startAnswering, phase, canPick, isWithinPickWindow, answerCountdown]);

  // Handle auto-closing when question is resolved
  useEffect(() => {
    if (isResolved && !pickSubmitted) {
      // If question is resolved and user didn't pick, close after a delay
      const timer = setTimeout(() => {
        router.back();
      }, 5000);

      return () => clearTimeout(timer);
    }
  }, [isResolved, pickSubmitted, router]);

  const handleSelectOption = (optionId: string) => {
    if (!isLocked) {
      setSelectedOption(optionId);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const handleSelectWager = (amount: number) => {
    if (!isLocked) {
      setSelectedWager(amount);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const handleSubmit = () => {
    if (!selectedOption || !question) return;

    // Double-check that we're still within the pick window
    if (!isWithinPickWindow()) {
      setShowTooLateMessage(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

      // Hide the message after 2 seconds
      setTimeout(() => {
        setShowTooLateMessage(false);
      }, 2000);

      return;
    }

    // Create the pick
    const newPick = {
      id: `pick-${Date.now()}`,
      questionId: question.id,
      optionId: selectedOption,
      wager: selectedWager,
      timestamp: Date.now()
    };

    // Submit the pick
    submitPick(question.id, selectedOption, selectedWager);
    setPickSubmitted(true);

    // Track metrics
    trackPickSubmitted({
      questionId: question.id,
      optionId: selectedOption,
      onTime: isWithinPickWindow(),
      remainingMs: answerCountdown * 1000
    });

    // Haptic feedback
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    // Mark the question as submitted for toast notifications
    markSubmitted();
    
    // Only close if the question isn't resolved yet
    if (!isResolved) {
      router.back();
    }
  };

  if (!question) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
        <View style={styles.emptyState}>
          <Text style={theme.typography.h2}>Question not found</Text>
          <Button variant="primary" onPress={() => router.back()} style={{ marginTop: 16 }}>
            <Text>Go Back</Text>
          </Button>
        </View>
      </SafeAreaView>
    );
  }

  const wagerOptions = [10, 25, 50, 100];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeButton}>
          <X size={24} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <View style={[
          styles.timerContainer,
          {
            backgroundColor: isLocked
              ? isResolved
                ? 'rgba(37, 99, 255, 0.08)'
                : 'rgba(239, 68, 68, 0.08)'
              : 'rgba(37, 99, 255, 0.08)'
          }
        ]}>
          {isResolved ? (
            <Clock size={16} color={theme.colors.textSecondary} />
          ) : isLocked ? (
            <Timer size={16} color={theme.colors.error} />
          ) : (
            <Timer size={16} color={theme.colors.brand} />
          )}
          <Text
            style={[
              styles.timer,
              {
                color: isLocked
                  ? isResolved
                    ? theme.colors.textSecondary
                    : theme.colors.error
                  : theme.colors.brand,
              },
            ]}
          >
            {isResolved
              ? 'Resolved'
              : isLocked
                ? 'Locked'
                : `${answerCountdown}s`
            }
          </Text>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, theme.typography.h1]}>{question.prompt}</Text>

        <View style={styles.optionsContainer}>
          {question.options.map((option) => (
            <TouchableOpacity
              key={option.id}
              onPress={() => handleSelectOption(option.id)}
              disabled={isLocked}
              activeOpacity={0.7}
              testID={`question-option-${option.id}`}
            >
              <Card
                style={[
                  styles.optionCard,
                  selectedOption === option.id && {
                    borderColor: theme.colors.brand,
                    borderWidth: 2,
                    backgroundColor: theme.colors.brandTint,
                  },
                  isLocked && styles.disabled,
                ]}
              >
                <Text
                  style={[
                    styles.optionText,
                    theme.typography.body,
                    selectedOption === option.id && {
                      color: theme.colors.brand,
                      fontWeight: '600',
                    },
                  ]}
                >
                  {option.label}
                </Text>
              </Card>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.wagerSection}>
          <Text style={[styles.wagerTitle, theme.typography.h2]}>Select Wager</Text>
          <View style={styles.wagerOptions}>
            {wagerOptions.map((amount) => (
              <TouchableOpacity
                key={amount}
                onPress={() => handleSelectWager(amount)}
                disabled={isLocked}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.wagerOption,
                    {
                      backgroundColor:
                        selectedWager === amount
                          ? theme.colors.brand
                          : theme.colors.card,
                      borderColor:
                        selectedWager === amount
                          ? theme.colors.brand
                          : theme.colors.border,
                    },
                    isLocked && styles.disabled,
                  ]}
                >
                  <Text
                    style={[
                      styles.wagerText,
                      {
                        color:
                          selectedWager === amount
                            ? theme.colors.card
                            : theme.colors.textPrimary,
                      },
                    ]}
                  >
                    {amount}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {isLocked && !isResolved && (
          <Card style={styles.lockedMessage}>
            <Text style={[theme.typography.caption, { textAlign: 'center' }]}>
              {phase === 'QuestionLocked' || phase === 'Resolving'
                ? 'Question is locked. Result will be available soon...'
                : 'Time expired. No more picks accepted.'}
            </Text>
          </Card>
        )}

        {isResolved && (
          <Card style={[styles.lockedMessage, {
            backgroundColor: pick === true
              ? 'rgba(34, 197, 94, 0.1)'
              : 'rgba(239, 68, 68, 0.1)',
            borderColor: pick === true
              ? theme.colors.success
              : theme.colors.error,
            borderWidth: 1
          }]}>
            <View style={styles.resolvedContainer}>
              {pick === true ? (
                <CheckCircle size={24} color={theme.colors.success} />
              ) : (
                <XCircle size={24} color={theme.colors.error} />
              )}
              <Text style={[theme.typography.body, {
                textAlign: 'center',
                marginTop: 8,
                color: pick === true ? theme.colors.success : theme.colors.error
              }]}>
                {pick === true
                  ? `Correct! You won ${selectedWager * 2} coins`
                  : `Wrong answer! You lost ${selectedWager} coins`}
              </Text>
              {question?.correctOptionId && (
                <Text style={[theme.typography.caption, {
                  textAlign: 'center',
                  marginTop: 8,
                  color: theme.colors.textSecondary
                }]}>
                  Correct answer: {question.options.find(o => o.id === question.correctOptionId)?.label}
                </Text>
              )}
            </View>
          </Card>
        )}

        {showTooLateMessage && (
          <Card style={[styles.lockedMessage, {
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            borderColor: theme.colors.error,
            borderWidth: 1
          }]}>
            <Text style={[theme.typography.caption, {
              textAlign: 'center',
              color: theme.colors.error
            }]}>
              Too late — pick window closed.
            </Text>
          </Card>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {isResolved ? (
          <Button
            variant="primary"
            onPress={() => router.back()}
            style={styles.submitButton}
          >
            <Text>Close</Text>
          </Button>
        ) : (
          <Button
            variant="primary"
            onPress={handleSubmit}
            disabled={!selectedOption || isLocked}
            style={[
              styles.submitButton,
              canPick() ? {} : { opacity: 0.5 } // Visual feedback that the button is disabled
            ]}
            testID="question-submit-button"
          >
            <Text>Submit Pick</Text>
          </Button>
        )}
      </View>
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
  resolvedContainer: {
    alignItems: 'center',
    padding: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  closeButton: {
    padding: 8,
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: 'rgba(37, 99, 255, 0.08)',
  },
  timer: {
    marginLeft: 4,
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  title: {
    marginBottom: 24,
    textAlign: 'center',
  },
  optionsContainer: {
    marginBottom: 32,
  },
  optionCard: {
    marginBottom: 12,
    minHeight: 80,
    justifyContent: 'center',
  },
  optionText: {
    textAlign: 'center',
  },
  wagerSection: {
    marginBottom: 24,
  },
  wagerTitle: {
    marginBottom: 16,
    textAlign: 'center',
  },
  wagerOptions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  wagerOption: {
    width: 75,
    height: 48,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wagerText: {
    fontSize: 16,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  lockedMessage: {
    marginBottom: 24,
  },
  footer: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  submitButton: {
    width: '100%',
  },
  disabled: {
    opacity: 0.5,
  },
});