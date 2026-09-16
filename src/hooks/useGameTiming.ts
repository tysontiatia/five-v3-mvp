import { useState, useEffect, useCallback, useRef } from 'react';
import { AppState } from 'react-native';
import { useStore } from '@/src/state/store';
import { QuestionFactory } from '@/src/services/QuestionFactory';
import { ResolutionService } from '@/src/services/ResolutionService';
import { DURATIONS } from '@/src/config/durations';
import { USE_ABSOLUTE_TIMERS, ENABLE_HAPTICS, TICK_INTERVAL_MS, ENGINE_SAFE_MODE } from '@/src/config/flags';
import * as Haptics from 'expo-haptics';
import {
    trackPhaseChange,
    trackQuestionShown,
    trackQuestionResolved,
    trackEngineReset
} from '@/src/lib/metrics';
import {
    advance,
    catchUp,
    initializeState,
    getRemainingSeconds,
    hasPhaseChanged,
    Phase,
    EngineState
} from '@/src/engine/phaseMachine';
import { now, hasTimePassed } from '@/src/utils/now';
import { invariant, registerInvariantRecoveryHandler } from '@/src/utils/invariant';
import { hasProcessedPhaseEntry, markPhaseEntryProcessed, resetPhaseEntryTracking } from '@/src/utils/phaseEntryTracking';
import { useServerClockSync } from './useServerClockSync';

/**
 * Game Timing System
 * ------------------
 * This hook manages the timing logic for live games with drift-proof absolute timestamps:
 * 
 * 1. Game Phase Cycle:
 *    - WaitingForNextQuestion: Period between games
 *    - QuestionOpen: Period where users can answer
 *    - QuestionLocked: Buffer before resolution
 *    - Resolving: Resolving the question
 *    - Intermission: Period after resolution
 * 
 * 2. Phase Machine Integration:
 *    - Uses a pure phase state machine for deterministic phase transitions
 *    - Automatically catches up if multiple phases were missed while in background
 *    - Separates timing logic from side effects
 * 
 * 3. Server Clock Sync:
 *    - Optional synchronization with server time for multi-client consistency
 *    - Handles network-based time corrections
 * 
 * Usage:
 *    const { gameCountdown, answerCountdown, isActiveInGame, phase, canPick } = useGameTiming();
 */

// Re-export the Phase type from the phase machine
export type GamePhase = Phase;

/**
 * Custom hook for managing game timing with drift-proof absolute timestamps and phase machine
 */
export const useGameTiming = () => {
    const {
        currentGameId,
        games,
        questionsByGame,
        addQuestion,
        lockQuestion,
        resolveQuestion,
        questionVersion,
        incrementQuestionVersion,
        activeQuestionId,
        setActiveQuestionId
    } = useStore();

    // Track if we've already reset the engine in this session
    const hasResetEngineRef = useRef(false);

    // Engine state from the phase machine
    const [engineState, setEngineState] = useState<EngineState>(initializeState());

    // Countdown states for UI
    const [gameCountdown, setGameCountdown] = useState(DURATIONS.NEW_QUESTION_INTERVAL);
    const [answerCountdown, setAnswerCountdown] = useState(0);

    // Expose the current phase from the engine state
    const phase = engineState.phase;

    // Seconds remaining in the current phase
    const [secondsLeft, setSecondsLeft] = useState(0);

    // App state tracking
    const appStateRef = useRef(AppState.currentState);

    // Optional server clock sync
    const { getNow } = useServerClockSync({
        enabled: false  // Not enabled by default
    });

    // Get current game and check if it's active (live)
    const currentGame = games.find((g) => g.id === currentGameId);
    const isActiveInGame = !!currentGame && currentGame.status === 'live';

    /**
     * Reset the engine state to a consistent state
     * This is used as a recovery mechanism when invariants fail in production
     */
    const resetEngine = useCallback((reason: string) => {
        if (hasResetEngineRef.current) {
            console.log('[SafeMode] Engine already reset this session, skipping additional reset');
            return;
        }

        console.log(`[SafeMode] Resetting engine state: ${reason}`);
        const currentTime = getNow();

        // Reset to WaitingForNextQuestion with fresh timestamps
        setEngineState(initializeState('WaitingForNextQuestion', currentTime));
        setGameCountdown(DURATIONS.NEW_QUESTION_INTERVAL);
        setAnswerCountdown(0);

        // Reset the phase entry tracking
        resetPhaseEntryTracking();

        // Track the reset for analytics
        trackEngineReset({
            reason,
            from: phase,
            context: {
                gameId: currentGameId,
                iteration: engineState.iteration
            }
        });

        // Mark that we've reset the engine this session
        hasResetEngineRef.current = true;
    }, [getNow, phase, currentGameId, engineState.iteration]);

    // Register recovery handlers for common invariant failures
    useEffect(() => {
        if (!ENGINE_SAFE_MODE) return;

        // Handler for invalid phase timing
        registerInvariantRecoveryHandler('invalid phase timing', (message, context) => {
            resetEngine(`Invalid phase timing: ${message}`);
        });

        // Handler for missing active question during QuestionOpen
        registerInvariantRecoveryHandler('missing activeQuestionId', (message, context) => {
            if (phase === 'QuestionOpen') {
                resetEngine(`Missing active question: ${message}`);
            }
        });

        return () => {
            // Cleanup handlers when component unmounts
            registerInvariantRecoveryHandler('invalid phase timing', undefined as any);
            registerInvariantRecoveryHandler('missing activeQuestionId', undefined as any);
        };
    }, [resetEngine, phase]);

    /**
     * Apply haptic feedback based on phase transitions
     */
    const applyHapticFeedback = useCallback((newPhase: GamePhase) => {
        if (!ENABLE_HAPTICS) return;

        switch (newPhase) {
            case 'QuestionOpen':
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                break;
            case 'QuestionLocked':
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                break;
            case 'Resolving':
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                break;
        }
    }, []);

    /**
     * Handle side effects when phase changes
     */
    const handlePhaseChange = useCallback((prevPhase: GamePhase, newPhase: GamePhase) => {
        // Skip if we're not in an active game
        if (!isActiveInGame || !currentGameId) return;

        console.log(`Phase change: ${prevPhase} -> ${newPhase}`);

        // Verify game status before proceeding with phase change
        if (currentGame?.status !== 'live') {
            console.warn(`Phase change attempted on non-live game: ${currentGameId} (status: ${currentGame?.status})`);
            return;
        }

        // PHASE-ENTRY LATCH: Check if we've already processed this exact phase entry
        if (hasProcessedPhaseEntry(currentGameId, engineState.iteration, newPhase)) {
            console.log(`[LATCH] Skipping duplicate phase entry: ${currentGameId}:${engineState.iteration}:${newPhase}`);
            return;
        }

        // Mark this phase entry as processed to prevent duplicates
        markPhaseEntryProcessed(currentGameId, engineState.iteration, newPhase);

        // Track metrics
        trackPhaseChange({
            prevPhase,
            phase: newPhase,
            atMs: now(),
            questionId: activeQuestionId || undefined
        });

        // Apply haptic feedback
        applyHapticFeedback(newPhase);

        // Handle phase-specific side effects
        try {
            if (newPhase === 'QuestionOpen') {
                // Verify game state before generating a question
                invariant(!!currentGameId, 'Cannot generate question without a game ID');

                // Generate new question when entering QuestionOpen phase
                const newQuestion = QuestionFactory.generate({ gameId: currentGameId });

                // Add to store
                addQuestion(currentGameId, newQuestion);

                // Set as active question
                setActiveQuestionId(newQuestion.id);

                // Track metrics
                trackQuestionShown({
                    questionId: newQuestion.id,
                    category: newQuestion.metadata?.category,
                    difficulty: newQuestion.metadata?.difficulty
                });

                console.log('New question generated:', {
                    id: newQuestion.id,
                    prompt: newQuestion.prompt
                });
            }
            else if (newPhase === 'QuestionLocked') {
                // Verify we have an active question before locking
                invariant(!!activeQuestionId, 'Cannot lock question without an active question ID');

                // Lock the question when entering QuestionLocked phase
                lockQuestion(currentGameId, activeQuestionId);

                console.log('Question locked:', activeQuestionId);
            }
            else if (newPhase === 'Resolving') {
                // Verify we have an active question before resolving
                invariant(!!activeQuestionId, 'Cannot resolve question without an active question ID');

                // Store a local copy of the activeQuestionId since it might get cleared during resolution
                const questionIdToResolve = activeQuestionId;

                // Resolve the question when entering Resolving phase
                const questions = questionsByGame[currentGameId] || [];
                const question = questions.find(q => q.id === questionIdToResolve);

                // Check if the question exists in the store, but don't throw an invariant violation
                // This makes the code more resilient to race conditions with the mockRunner
                if (!question) {
                    console.warn(`Active question ${questionIdToResolve} not found in store. Skipping resolution.`);
                    console.warn(`This may happen due to a race condition with the mock runner.`);
                    return;
                }

                if (question) {
                    // Get the resolution
                    const { correctOptionId } = ResolutionService.resolve(question);

                    // Update the store
                    resolveQuestion(currentGameId, questionIdToResolve, correctOptionId);

                    // Track metrics
                    trackQuestionResolved({
                        questionId: question.id,
                        correctOptionId,
                        resolveLatencyMs: now() - engineState.endsAtMs
                    });

                    console.log('Question resolved:', questionIdToResolve, 'Correct option:', correctOptionId);
                }
            }
        } catch (error) {
            // Log error with detailed diagnostic information but don't crash
            console.error(`Error in phase handler for ${newPhase}:`, error);
            console.error(`Diagnostic info: gameId=${currentGameId}, activeQuestionId=${activeQuestionId}, 
                phase=${phase}, questionCount=${questionsByGame[currentGameId]?.length || 0}`);

            // If this is in the Resolving phase, try to help debug question issues
            if (newPhase === 'Resolving' && activeQuestionId) {
                const questions = questionsByGame[currentGameId] || [];
                const questionIds = questions.map(q => q.id).join(', ');
                console.error(`Available question IDs: ${questionIds}`);
            }
        }
    }, [
        isActiveInGame,
        currentGameId,
        activeQuestionId,
        questionsByGame,
        addQuestion,
        lockQuestion,
        resolveQuestion,
        engineState.endsAtMs,
        applyHapticFeedback
    ]);

    /**
     * Process the current state and handle transitions
     */
    const processGameState = useCallback(() => {
        if (!isActiveInGame) return;

        // Get the current time, using server time if available
        const currentTime = getNow();

        // Verify engine state has valid timestamps
        invariant(
            engineState.startedAtMs > 0 && engineState.endsAtMs >= engineState.startedAtMs,
            'Invalid phase timing detected',
            { phase: engineState.phase, engineState }
        );

        // Verify that if we're in QuestionOpen and should have an active question
        if (engineState.phase === 'QuestionOpen') {
            invariant(
                !!activeQuestionId,
                'Missing activeQuestionId during QuestionOpen phase',
                { engineState }
            );
        }

        // Keep track of the previous phase for change detection
        const prevPhase = engineState.phase;

        // Get the next state from the phase machine
        const nextState = advance(engineState, { now: currentTime });

        // Only update if the state has changed
        if (nextState !== engineState) {
            setEngineState(nextState);

            // Handle phase change side effects
            if (hasPhaseChanged(engineState, nextState)) {
                handlePhaseChange(prevPhase, nextState.phase);
            }
        }

        // Update countdown displays
        const timeRemaining = getRemainingSeconds(engineState, { now: currentTime });
        setSecondsLeft(timeRemaining);

        // Update the appropriate countdown for UI based on the current phase
        if (engineState.phase === 'WaitingForNextQuestion') {
            setGameCountdown(timeRemaining);
        } else if (engineState.phase === 'QuestionOpen') {
            setAnswerCountdown(timeRemaining);
        }
    }, [isActiveInGame, engineState, getNow, handlePhaseChange]);

    /**
     * Process resuming from background, catching up multiple phases if needed
     */
    const processCatchUp = useCallback(() => {
        if (!isActiveInGame) return;

        console.log('Catching up game state after resume');

        try {
            // Get the current time, using server time if available
            const currentTime = getNow();

            // Verify we have valid state before trying to catch up
            invariant(
                engineState.startedAtMs > 0,
                'Invalid engine state during catch-up',
                { phase: engineState.phase, startedAtMs: engineState.startedAtMs }
            );

            // Keep track of the previous phase
            const prevPhase = engineState.phase;

            // Catch up the state, advancing through missed phases (max 10 iterations)
            const nextState = catchUp(engineState, { now: currentTime }, 10);

            // Only update if the state has changed
            if (nextState !== engineState) {
                setEngineState(nextState);

                // Log the catch-up
                if (hasPhaseChanged(engineState, nextState)) {
                    console.log(`Caught up from ${prevPhase} to ${nextState.phase}`);
                    handlePhaseChange(prevPhase, nextState.phase);
                }
            }
        } catch (error) {
            console.error('Error during catch-up:', error);

            // In safe mode, reset the engine on catch-up errors
            if (ENGINE_SAFE_MODE) {
                resetEngine('Error during background catch-up');
            }
        }

        // Update countdowns
        const currentTime = getNow();
        const timeRemaining = getRemainingSeconds(engineState, { now: currentTime });
        setSecondsLeft(timeRemaining);

        if (engineState.phase === 'WaitingForNextQuestion') {
            setGameCountdown(timeRemaining);
        } else if (engineState.phase === 'QuestionOpen') {
            setAnswerCountdown(timeRemaining);
        }
    }, [isActiveInGame, engineState, getNow, handlePhaseChange]);

    /**
     * Start answering a question - called when the question modal is opened
     */
    const startAnswering = useCallback(() => {
        if (phase !== 'QuestionOpen') return;
        setAnswerCountdown(getRemainingSeconds(engineState, { now: getNow() }));
    }, [phase, engineState, getNow]);

    // Game status change detection
    const prevGameStatusRef = useRef<string | null>(null);

    // Initialize or reset the engine state when joining a live game or when game status changes
    useEffect(() => {
        const gameStatus = currentGame?.status;
        const prevGameStatus = prevGameStatusRef.current;

        // Update the previous status reference
        prevGameStatusRef.current = gameStatus || null;

        // Handle status transitions
        if (gameStatus !== prevGameStatus) {
            console.log(`Game status changed: ${prevGameStatus || 'none'} -> ${gameStatus || 'none'}`);

            // Reset phase entry tracking when game status changes
            resetPhaseEntryTracking();

            // Transition to live game
            if (gameStatus === 'live') {
                console.log('Initializing engine state for live game');
                const currentTime = getNow();
                setEngineState(initializeState('WaitingForNextQuestion', currentTime));
            }
            // Transition out of live game
            else if (prevGameStatus === 'live' && (gameStatus === 'upcoming' || gameStatus === 'final')) {
                console.log(`Game is now ${gameStatus}, resetting engine state`);
                setEngineState(initializeState());
                setGameCountdown(0);
                setAnswerCountdown(0);
            }
        }
        // Initial setup for a live game with uninitialized engine
        else if (isActiveInGame && engineState.startedAtMs === 0) {
            console.log('Initial setup for live game');
            const currentTime = getNow();
            setEngineState(initializeState('WaitingForNextQuestion', currentTime));
        }
    }, [isActiveInGame, currentGame?.status, engineState.startedAtMs, getNow]);

    // Main timer effect - runs a tick at the configured interval for optimal performance
    useEffect(() => {
        if (!isActiveInGame) return;

        const tickInterval = setInterval(() => {
            processGameState();
        }, TICK_INTERVAL_MS);

        return () => clearInterval(tickInterval);
    }, [isActiveInGame, processGameState]);

    // Listen for app state changes (background/foreground)
    useEffect(() => {
        const subscription = AppState.addEventListener('change', (nextAppState) => {
            const wasBackground = appStateRef.current.match(/inactive|background/);
            const isActive = nextAppState === 'active';

            // App came to foreground
            if (wasBackground && isActive) {
                console.log('App came to foreground, syncing and catching up game state');
                processCatchUp();
            }

            appStateRef.current = nextAppState;
        });

        return () => {
            subscription.remove();
        };
    }, [processCatchUp]);

    /**
     * Check if user can still pick an answer
     * This is used to determine if the question is locked in the UI
     */
    const canPick = useCallback(() => {
        const result = phase === 'QuestionOpen' && secondsLeft > 0;
        console.log(`canPick() called: phase=${phase}, secondsLeft=${secondsLeft}, result=${result}`);
        return result;
    }, [phase, secondsLeft]);

    /**
     * Check if we're within the pick window
     * This is more lenient than canPick() to prevent UI flicker 
     * when the question modal is shown near phase transition boundaries
     */
    const isWithinPickWindow = useCallback(() => {
        // Allow a small grace period even after QuestionOpen officially ends
        // This prevents UI flashing/flicker due to timing edge cases
        return phase === 'QuestionOpen' || 
              (phase === 'QuestionLocked' && secondsLeft > DURATIONS.LOCK_BUFFER - 2);
    }, [phase, secondsLeft]);
    
    /**
     * Calculate seconds until the next question will be generated
     * This is useful for UI messaging to users
     */
    const secondsUntilNextQuestion = useCallback((): number => {
        if (phase === 'WaitingForNextQuestion') {
            return secondsLeft;
        } else {
            const remainingInPhase = secondsLeft;
            
            // Add remaining time across all phases until we reach a new question
            switch (phase) {
                case 'QuestionOpen':
                    return remainingInPhase + DURATIONS.LOCK_BUFFER + 
                           DURATIONS.RESOLVE_WINDOW + DURATIONS.INTERMISSION;
                case 'QuestionLocked':
                    return remainingInPhase + DURATIONS.RESOLVE_WINDOW + DURATIONS.INTERMISSION;
                case 'Resolving':
                    return remainingInPhase + DURATIONS.INTERMISSION;
                case 'Intermission':
                    return remainingInPhase;
                default:
                    return DURATIONS.NEW_QUESTION_INTERVAL;
            }
        }
    }, [phase, secondsLeft]);

    /**
     * Force transition to the next phase (for debugging only)
     */
    const debugForceNextPhase = useCallback(() => {
        if (!__DEV__) return;

        const now = getNow();
        const nextState = advance(engineState, {
            now: engineState.endsAtMs + 1 // Just past the end time
        });

        if (nextState !== engineState) {
            const prevPhase = engineState.phase;
            setEngineState(nextState);

            if (hasPhaseChanged(engineState, nextState)) {
                handlePhaseChange(prevPhase, nextState.phase);
            }
        }
    }, [engineState, getNow, handlePhaseChange]);

    return {
        gameCountdown,
        answerCountdown,
        secondsLeft,
        isActiveInGame,
        phase,
        activeQuestionId,
        questionVersion,
        engineState,
        startAnswering,
        canPick,
        isWithinPickWindow,
        secondsUntilNextQuestion,
        debugForceNextPhase,
    };
};
