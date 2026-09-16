/**
 * Analytics service
 * 
 * Provides analytics tracking functions that are no-ops by default.
 * When ENABLE_ANALYTICS is true, these will send events to the analytics provider.
 */

import { ENABLE_ANALYTICS } from '@/src/config/flags';
import { Question, Pick } from '@/src/types';

// Event names for consistency
export const EVENT = {
    PHASE_CHANGE: 'game_phase_change',
    QUESTION_SHOWN: 'question_shown',
    PICK_SUBMITTED: 'pick_submitted',
    QUESTION_RESOLVED: 'question_resolved',
};

/**
 * Track phase changes in the game cycle
 */
export const trackPhaseChange = (
    prevPhase: string,
    newPhase: string,
    metadata?: Record<string, any>
): void => {
    if (!ENABLE_ANALYTICS) return;

    console.log('[Analytics]', EVENT.PHASE_CHANGE, { prevPhase, newPhase, ...metadata });
    // Implementation will connect to actual analytics service
};

/**
 * Track when a question is shown to the user
 */
export const trackQuestionShown = (
    question: Question,
    metadata?: Record<string, any>
): void => {
    if (!ENABLE_ANALYTICS) return;

    console.log('[Analytics]', EVENT.QUESTION_SHOWN, {
        questionId: question.id,
        gameId: question.gameId,
        ...metadata,
    });
    // Implementation will connect to actual analytics service
};

/**
 * Track when a user submits a pick
 */
export const trackPickSubmitted = (
    pick: Pick,
    metadata?: Record<string, any>
): void => {
    if (!ENABLE_ANALYTICS) return;

    console.log('[Analytics]', EVENT.PICK_SUBMITTED, {
        pickId: pick.id,
        questionId: pick.questionId,
        optionId: pick.optionId,
        wager: pick.wager,
        ...metadata,
    });
    // Implementation will connect to actual analytics service
};

/**
 * Track when a question is resolved
 */
export const trackResolved = (
    question: Question,
    metadata?: Record<string, any>
): void => {
    if (!ENABLE_ANALYTICS) return;

    console.log('[Analytics]', EVENT.QUESTION_RESOLVED, {
        questionId: question.id,
        gameId: question.gameId,
        correctOptionId: question.correctOptionId,
        ...metadata,
    });
    // Implementation will connect to actual analytics service
};
