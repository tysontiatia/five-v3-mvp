/**
 * Tests for useGameTiming hook resume functionality
 */

import { renderHook, act } from '@testing-library/react-hooks';
import { useGameTiming } from '../useGameTiming';
import { AppState } from 'react-native';
import * as phaseMachine from '@/src/engine/phaseMachine';

// Mock dependencies
jest.mock('@/src/state/store', () => ({
    useStore: () => ({
        currentGameId: 'game-1',
        games: [{ id: 'game-1', status: 'live' }],
        questionsByGame: {},
        addQuestion: jest.fn(),
        lockQuestion: jest.fn(),
        resolveQuestion: jest.fn(),
        questionVersion: 0,
        incrementQuestionVersion: jest.fn(),
        activeQuestionId: null,
        setActiveQuestionId: jest.fn(),
    }),
}));

jest.mock('@/src/services/QuestionFactory', () => ({
    QuestionFactory: {
        generate: jest.fn(() => ({
            id: 'question-1',
            gameId: 'game-1',
            prompt: 'Test question?',
            options: [
                { id: 'option-1', label: 'Option 1' },
                { id: 'option-2', label: 'Option 2' },
            ],
            status: 'open',
        })),
    },
}));

jest.mock('@/src/services/ResolutionService', () => ({
    ResolutionService: {
        resolve: jest.fn(() => ({ correctOptionId: 'option-1' })),
    },
}));

jest.mock('@/src/lib/analytics', () => ({
    trackPhaseChange: jest.fn(),
    trackQuestionShown: jest.fn(),
    trackResolved: jest.fn(),
    trackPickSubmitted: jest.fn(),
}));

jest.mock('@/src/hooks/useServerClockSync', () => ({
    useServerClockSync: () => ({
        getNow: () => Date.now(),
        clockOffsetMs: 0,
        syncClock: jest.fn(),
    }),
}));

describe('useGameTiming - resume behavior', () => {
    // Store original implementations
    const originalInitialize = phaseMachine.initializeState;
    const originalAdvance = phaseMachine.advance;
    const originalCatchUp = phaseMachine.catchUp;

    // Mock AppState events
    let appStateListener: ((state: string) => void) | null = null;
    const mockAppStateChange = (newState: string) => {
        if (appStateListener) {
            appStateListener(newState);
        }
    };

    beforeEach(() => {
        jest.resetAllMocks();

        // Mock AppState
        jest.spyOn(AppState, 'addEventListener').mockImplementation((event, callback) => {
            if (event === 'change') {
                appStateListener = callback;
            }
            return {
                remove: jest.fn(),
            };
        });

        // Mock Date.now to control time
        jest.spyOn(Date, 'now').mockImplementation(() => 1000);

        // Mock phase machine
        jest.spyOn(phaseMachine, 'initializeState');
        jest.spyOn(phaseMachine, 'advance');
        jest.spyOn(phaseMachine, 'catchUp');
    });

    afterEach(() => {
        jest.restoreAllMocks();
        appStateListener = null;
    });

    it('should catch up when resuming from background with a single phase change', () => {
        // Setup initial state
        const { result } = renderHook(() => useGameTiming());

        expect(result.current.phase).toBe('WaitingForNextQuestion');

        // App goes to background
        mockAppStateChange('background');

        // Fast-forward time by one phase duration
        jest.spyOn(Date, 'now').mockImplementation(() => 1000 + 35000); // 35 seconds later

        // App comes to foreground
        act(() => {
            mockAppStateChange('active');
        });

        // Verify catchUp was called
        expect(phaseMachine.catchUp).toHaveBeenCalled();

        // Verify phase has advanced
        expect(result.current.phase).toBe('QuestionOpen');
    });

    it('should catch up when resuming from background with multiple phase changes', () => {
        // Setup initial state
        const { result } = renderHook(() => useGameTiming());

        expect(result.current.phase).toBe('WaitingForNextQuestion');

        // App goes to background
        mockAppStateChange('background');

        // Fast-forward time by multiple phase durations (60 seconds should cross 3 phases)
        jest.spyOn(Date, 'now').mockImplementation(() => 1000 + 60000);

        // App comes to foreground
        act(() => {
            mockAppStateChange('active');
        });

        // Verify catchUp was called
        expect(phaseMachine.catchUp).toHaveBeenCalled();

        // Verify phase has advanced multiple steps (exact phase will depend on durations)
        expect(result.current.phase).not.toBe('WaitingForNextQuestion');
    });

    it('should handle phase transitions and trigger associated side effects', () => {
        const { result } = renderHook(() => useGameTiming());

        // Mock Question Factory
        const mockQuestionFactory = require('@/src/services/QuestionFactory').QuestionFactory;

        // Fast-forward to QuestionOpen phase
        jest.spyOn(Date, 'now').mockImplementation(() => 1000 + 35000);

        // App comes to foreground to trigger catch-up
        act(() => {
            mockAppStateChange('active');
        });

        // Verify question was generated
        expect(mockQuestionFactory.generate).toHaveBeenCalled();
    });
});
