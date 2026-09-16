/**
 * Tests for the phase machine
 */
import {
    advance,
    catchUp,
    initializeState,
    EngineState,
    Phase,
    PHASE_SEQUENCE,
    PHASE_DURATIONS
} from '../phaseMachine';

describe('phaseMachine', () => {
    // Use fixed durations for testing
    const TEST_DURATIONS = {
        WaitingForNextQuestion: 30,
        QuestionOpen: 15,
        QuestionLocked: 5,
        Resolving: 5,
        Intermission: 5
    };

    // Override the actual durations for testing
    beforeEach(() => {
        for (const phase of PHASE_SEQUENCE) {
            PHASE_DURATIONS[phase] = TEST_DURATIONS[phase];
        }
    });

    describe('advance', () => {
        it('should not advance when current time is before end time', () => {
            const baseTime = 1000;
            const state = initializeState('WaitingForNextQuestion', baseTime);
            const newState = advance(state, { now: baseTime + 5000 });

            expect(newState).toBe(state); // Should be the same object reference
        });

        it('should advance to the next phase when current time is at or past end time', () => {
            const baseTime = 1000;
            const state = initializeState('WaitingForNextQuestion', baseTime);
            const endTime = state.endsAtMs;
            const newState = advance(state, { now: endTime });

            expect(newState.phase).toBe('QuestionOpen');
            expect(newState.startedAtMs).toBe(endTime);
            expect(newState.endsAtMs).toBe(endTime + TEST_DURATIONS.QuestionOpen * 1000);
        });

        it('should correctly cycle through all phases', () => {
            let state = initializeState('WaitingForNextQuestion', 1000);

            // Test cycling through all phases
            for (let i = 0; i < PHASE_SEQUENCE.length; i++) {
                const currentPhase = state.phase;
                const nextPhaseIndex = (PHASE_SEQUENCE.indexOf(currentPhase) + 1) % PHASE_SEQUENCE.length;
                const nextPhase = PHASE_SEQUENCE[nextPhaseIndex];

                // Advance to the end of the current phase
                state = advance(state, { now: state.endsAtMs });

                expect(state.phase).toBe(nextPhase);
            }
        });

        it('should increment iteration when transitioning from Intermission to WaitingForNextQuestion', () => {
            let state = initializeState('Intermission', 1000);
            expect(state.iteration).toBe(0);

            // Advance to the next phase (should be WaitingForNextQuestion)
            state = advance(state, { now: state.endsAtMs });

            expect(state.phase).toBe('WaitingForNextQuestion');
            expect(state.iteration).toBe(1);
        });

        it('should not increment iteration for other phase transitions', () => {
            let state = initializeState('WaitingForNextQuestion', 1000);
            expect(state.iteration).toBe(0);

            // Advance to the next phase (should be QuestionOpen)
            state = advance(state, { now: state.endsAtMs });

            expect(state.phase).toBe('QuestionOpen');
            expect(state.iteration).toBe(0);
        });

        it('should handle time overage correctly', () => {
            const baseTime = 1000;
            const state = initializeState('WaitingForNextQuestion', baseTime);
            const overageMs = 2000; // 2 seconds over

            // Advance with overage
            const newState = advance(state, { now: state.endsAtMs + overageMs });

            expect(newState.phase).toBe('QuestionOpen');
            expect(newState.startedAtMs).toBe(state.endsAtMs);
            expect(newState.endsAtMs).toBe(state.endsAtMs + TEST_DURATIONS.QuestionOpen * 1000);
        });
    });

    describe('catchUp', () => {
        it('should advance multiple phases if necessary', () => {
            const baseTime = 1000;
            const state = initializeState('WaitingForNextQuestion', baseTime);

            // Calculate time needed to skip ahead 3 phases
            const skipTime =
                TEST_DURATIONS.WaitingForNextQuestion +
                TEST_DURATIONS.QuestionOpen +
                TEST_DURATIONS.QuestionLocked;

            // Advance multiple phases
            const newState = catchUp(state, { now: baseTime + (skipTime * 1000) });

            // Should be in the Resolving phase
            expect(newState.phase).toBe('Resolving');
        });

        it('should respect maxIterations parameter', () => {
            const baseTime = 1000;
            const state = initializeState('WaitingForNextQuestion', baseTime);

            // Calculate time needed to skip ahead all phases and more
            const skipTime =
                TEST_DURATIONS.WaitingForNextQuestion +
                TEST_DURATIONS.QuestionOpen +
                TEST_DURATIONS.QuestionLocked +
                TEST_DURATIONS.Resolving +
                TEST_DURATIONS.Intermission +
                50; // Add extra time to ensure we would cycle more than once

            // Advance with maxIterations of 3 (should stop after 3 phases)
            const newState = catchUp(state, { now: baseTime + (skipTime * 1000) }, 3);

            // Should have advanced 3 phases from WaitingForNextQuestion
            const expectedPhaseIndex = (PHASE_SEQUENCE.indexOf('WaitingForNextQuestion') + 3) % PHASE_SEQUENCE.length;
            const expectedPhase = PHASE_SEQUENCE[expectedPhaseIndex];

            expect(newState.phase).toBe(expectedPhase);
        });

        it('should not advance if current time is before end time', () => {
            const baseTime = 1000;
            const state = initializeState('WaitingForNextQuestion', baseTime);

            // Try to catch up but the time is still within the current phase
            const newState = catchUp(state, { now: baseTime + 5000 });

            expect(newState).toBe(state); // Should be the same object reference
        });

        it('should handle a full cycle correctly', () => {
            const baseTime = 1000;
            const state = initializeState('WaitingForNextQuestion', baseTime);

            // Calculate time for one full cycle plus a bit more
            const fullCycleTime =
                TEST_DURATIONS.WaitingForNextQuestion +
                TEST_DURATIONS.QuestionOpen +
                TEST_DURATIONS.QuestionLocked +
                TEST_DURATIONS.Resolving +
                TEST_DURATIONS.Intermission +
                5; // Add a bit more to ensure we start the next cycle

            // Advance a full cycle
            const newState = catchUp(state, { now: baseTime + (fullCycleTime * 1000) });

            // Should be back in WaitingForNextQuestion but with iteration 1
            expect(newState.phase).toBe('WaitingForNextQuestion');
            expect(newState.iteration).toBe(1);
        });
    });
});
