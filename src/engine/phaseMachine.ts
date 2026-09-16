/**
 * Pure Phase Machine
 * 
 * A deterministic state machine that handles phase transitions based on time.
 * This module contains pure functions with no side effects - all state transitions
 * are determined solely by the current state and the provided context.
 */

import { DURATIONS } from '@/src/config/durations';

/**
 * Game phases in sequential order
 */
export type Phase =
    | 'WaitingForNextQuestion'
    | 'QuestionOpen'
    | 'QuestionLocked'
    | 'Resolving'
    | 'Intermission';

/**
 * The ordered sequence of phases in the game cycle
 */
export const PHASE_SEQUENCE: Phase[] = [
    'WaitingForNextQuestion',
    'QuestionOpen',
    'QuestionLocked',
    'Resolving',
    'Intermission'
];

/**
 * The duration of each phase in seconds
 */
export const PHASE_DURATIONS: Record<Phase, number> = {
    WaitingForNextQuestion: DURATIONS.NEW_QUESTION_INTERVAL,
    QuestionOpen: DURATIONS.PICK_WINDOW,
    QuestionLocked: DURATIONS.LOCK_BUFFER,
    Resolving: DURATIONS.RESOLVE_WINDOW,
    Intermission: DURATIONS.INTERMISSION
};

/**
 * Engine state representing the current phase and timing
 */
export interface EngineState {
    phase: Phase;
    endsAtMs: number;
    startedAtMs: number;
    iteration: number;
}

/**
 * Context provided to the engine for state transitions
 */
export interface EngineCtx {
    now: number;
}

/**
 * Initialize the engine state with the given phase
 */
export function initializeState(phase: Phase = 'WaitingForNextQuestion', nowMs: number = Date.now()): EngineState {
    const durationMs = PHASE_DURATIONS[phase] * 1000;

    return {
        phase,
        startedAtMs: nowMs,
        endsAtMs: nowMs + durationMs,
        iteration: 0
    };
}

/**
 * Get the next phase in the sequence
 */
export function getNextPhase(currentPhase: Phase): Phase {
    const currentIndex = PHASE_SEQUENCE.indexOf(currentPhase);
    const nextIndex = (currentIndex + 1) % PHASE_SEQUENCE.length;
    return PHASE_SEQUENCE[nextIndex];
}

/**
 * Calculate the next state based on the current state and context
 * Pure function with no side effects
 */
export function advance(state: EngineState, ctx: EngineCtx): EngineState {
    // If we haven't reached the end time yet, return the current state
    if (ctx.now < state.endsAtMs) {
        return state;
    }

    // Determine the next phase in the sequence
    const nextPhase = getNextPhase(state.phase);

    // Calculate how much time we're over by
    const overageMs = ctx.now - state.endsAtMs;

    // Calculate the new phase duration in milliseconds
    const nextPhaseDurationMs = PHASE_DURATIONS[nextPhase] * 1000;

    // Calculate new end time, accounting for any overage
    const newEndsAtMs = ctx.now + nextPhaseDurationMs - (overageMs % nextPhaseDurationMs);

    // Determine if we need to increment the iteration counter
    // (only increment when transitioning from Intermission to WaitingForNextQuestion)
    const newIteration =
        state.phase === 'Intermission' && nextPhase === 'WaitingForNextQuestion'
            ? state.iteration + 1
            : state.iteration;

    return {
        phase: nextPhase,
        startedAtMs: ctx.now - overageMs,
        endsAtMs: newEndsAtMs,
        iteration: newIteration
    };
}

/**
 * Catch up the state to the current time by advancing through phases as needed
 * Returns a new state that is caught up, advancing at most maxIterations times
 */
export function catchUp(state: EngineState, ctx: EngineCtx, maxIterations: number = 10): EngineState {
    let currentState = state;
    let iterations = 0;

    while (ctx.now >= currentState.endsAtMs && iterations < maxIterations) {
        currentState = advance(currentState, ctx);
        iterations++;
    }

    return currentState;
}

/**
 * Get the remaining time in the current phase in seconds
 */
export function getRemainingSeconds(state: EngineState, ctx: EngineCtx): number {
    return Math.max(0, Math.floor((state.endsAtMs - ctx.now) / 1000));
}

/**
 * Determine if the phase just changed this tick
 */
export function hasPhaseChanged(prevState: EngineState, nextState: EngineState): boolean {
    return prevState.phase !== nextState.phase;
}
