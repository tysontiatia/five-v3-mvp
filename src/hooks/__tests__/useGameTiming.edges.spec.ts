/**
 * Tests for useGameTiming hook edge cases
 */

import { renderHook, act } from '@testing-library/react-hooks';
import { useGameTiming } from '../useGameTiming';
import * as phaseMachine from '@/src/engine/phaseMachine';

// Mock dependencies
jest.mock('@/src/state/store', () => ({
    useStore: () => ({
        currentGameId: 'game-1',
        games: [{ id: 'game-1', status: 'live' }],
        questionsByGame: {
            'game-1': [
                {
                    id: 'question-1',
                    gameId: 'game-1',
                    prompt: 'Test question?',
                    options: [
                        { id: 'option-1', label: 'Option 1' },
                        { id: 'option-2', label: 'Option 2' },
                    ],
                    status: 'open',
                },
            ],
        },
        addQuestion: jest.fn(),
        lockQuestion: jest.fn(),
        resolveQuestion: jest.fn(),
        questionVersion: 0,
        incrementQuestionVersion: jest.fn(),
        activeQuestionId: 'question-1',
        setActiveQuestionId: jest.fn(),
    }),
}));

jest.mock('@/src/hooks/useServerClockSync', () => ({
    useServerClockSync: () => ({
        getNow: () => Date.now(),
        clockOffsetMs: 0,
        syncClock: jest.fn(),
    }),
}));

describe('useGameTiming - edge cases', () => {
    let originalNow: () => number;

    beforeEach(() => {
        jest.resetAllMocks();
        originalNow = Date.now;
    });

    afterEach(() => {
        Date.now = originalNow;
    });

    it('should allow picks exactly at phase boundary', () => {
        // Mock initializeState to force QuestionOpen phase with a specific end time
        const mockEndTime = 1000; // 1 second in the future
        jest.spyOn(phaseMachine, 'initializeState').mockReturnValue({
            phase: 'QuestionOpen',
            startedAtMs: 0,
            endsAtMs: mockEndTime,
            iteration: 0,
        });

        // Set current time to exactly the phase boundary
        Date.now = jest.fn().mockReturnValue(mockEndTime);

        const { result } = renderHook(() => useGameTiming());

        // Check if we can still pick at the exact boundary
        expect(result.current.isWithinPickWindow()).toBe(true);
    });

    it('should block picks after phase boundary', () => {
        // Mock initializeState to force QuestionOpen phase with a specific end time
        const mockEndTime = 1000; // 1 second in the future
        jest.spyOn(phaseMachine, 'initializeState').mockReturnValue({
            phase: 'QuestionOpen',
            startedAtMs: 0,
            endsAtMs: mockEndTime,
            iteration: 0,
        });

        // Set current time to 1ms after the phase boundary
        Date.now = jest.fn().mockReturnValue(mockEndTime + 1);

        // Mock advance to transition to QuestionLocked
        jest.spyOn(phaseMachine, 'advance').mockImplementation(() => ({
            phase: 'QuestionLocked',
            startedAtMs: mockEndTime,
            endsAtMs: mockEndTime + 5000, // 5 seconds in the future
            iteration: 0,
        }));

        const { result } = renderHook(() => useGameTiming());

        // Trigger a process cycle to ensure the phase transitions
        act(() => {
            // @ts-ignore - accessing private method for testing
            result.current.processGameState();
        });

        // Check if we can no longer pick after the boundary
        expect(result.current.isWithinPickWindow()).toBe(false);
    });

    it('should handle rapid phase transitions correctly', () => {
        // Setup test
        const { result } = renderHook(() => useGameTiming());

        // Mock the phase machine to simulate rapid transitions
        const mockAdvance = jest.spyOn(phaseMachine, 'catchUp');

        // First simulate a large time jump that would cause multiple phase transitions
        mockAdvance.mockImplementation(() => ({
            phase: 'Resolving', // Jumped ahead several phases
            startedAtMs: 5000,
            endsAtMs: 10000,
            iteration: 0,
        }));

        // Trigger the catch up
        act(() => {
            // @ts-ignore - accessing private method for testing
            result.current.processCatchUp();
        });

        // Verify we ended up in the correct phase after multiple transitions
        expect(result.current.phase).toBe('Resolving');
    });
});
