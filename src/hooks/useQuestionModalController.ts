/**
 * Question Modal Controller Hook
 * 
 * Manages the display logic for question modals, including:
 * - Auto-opening when new questions are available
 * - Closing modals when phases change
 * - Providing appropriate user feedback via toasts
 * - Tracking submission status for the current question
 */

import { useEffect, useCallback, useRef, useState } from 'react';
import { useGameTiming } from './useGameTiming';
import { useStore } from '@/src/state/store';
import { DURATIONS } from '@/src/config/durations';

type ModalController = {
    // Mark that the user has submitted a pick for the current question
    markSubmitted: () => void;
};

/**
 * Hook to control the question modal display
 * 
 * This hook can be used in two ways:
 * 1. From a parent component to control modal display and get toast notifications
 * 2. From inside the modal itself to just mark a question as submitted
 * 
 * @param openModal Function to open the modal (optional if only using markSubmitted)
 * @param closeModal Function to close the modal (optional if only using markSubmitted)
 * @param showToast Optional function to display toast messages
 * @returns Controller object with markSubmitted function
 */
export const useQuestionModalController = (
    openModal: (questionId: string) => void = () => { },
    closeModal: () => void = () => { },
    showToast?: (message: string) => void
): ModalController => {
    const {
        phase,
        activeQuestionId,
        canPick,
        questionVersion,
        secondsLeft
    } = useGameTiming();

    // Track if the user has submitted a pick for the current question window
    const [hasSubmitted, setHasSubmitted] = useState(false);

    // Track the last seen question version to prevent duplicate opens
    const lastSeenVersionRef = useRef(questionVersion);

    // Track the last question ID to prevent opening the same question twice
    const lastQuestionIdRef = useRef<string | null>(null);

    // Calculate seconds until next question based on the current phase
    const secondsUntilNextQuestion = useCallback(() => {
        if (phase === 'WaitingForNextQuestion') {
            return secondsLeft;
        } else {
            const remainingInThisPhase = secondsLeft;

            // Add up the remaining time across all phases until we reach WaitingForNextQuestion
            switch (phase) {
                case 'QuestionOpen':
                    return remainingInThisPhase + DURATIONS.LOCK_BUFFER + DURATIONS.RESOLVE_WINDOW + DURATIONS.INTERMISSION;
                case 'QuestionLocked':
                    return remainingInThisPhase + DURATIONS.RESOLVE_WINDOW + DURATIONS.INTERMISSION;
                case 'Resolving':
                    return remainingInThisPhase + DURATIONS.INTERMISSION;
                case 'Intermission':
                    return remainingInThisPhase;
                default:
                    return DURATIONS.NEW_QUESTION_INTERVAL;
            }
        }
    }, [phase, secondsLeft]);

    // Reset submission status when a new question comes in
    useEffect(() => {
        if (questionVersion > lastSeenVersionRef.current) {
            setHasSubmitted(false);
            lastSeenVersionRef.current = questionVersion;
        }
    }, [questionVersion]);

    // Auto-open modal when a new question is available and can be picked
    useEffect(() => {
        if (activeQuestionId && phase === 'QuestionOpen') {
            // Only open if we haven't seen this question before
            if (lastQuestionIdRef.current !== activeQuestionId) {
                console.log('Auto-opening question modal:', activeQuestionId);
                lastQuestionIdRef.current = activeQuestionId;

                // Small timeout to ensure state is stable before opening
                // This prevents race conditions with phase transitions
                setTimeout(() => {
                    if (canPick()) {
                        openModal(activeQuestionId);
                    }
                }, 50);
            }
        }
    }, [activeQuestionId, canPick, phase, openModal]);

    // Close modal when phase changes away from QuestionOpen
    useEffect(() => {
        if (phase !== 'QuestionOpen' && lastQuestionIdRef.current) {
            console.log('Phase changed, closing question modal');
            // Only try to close if we have a current question ID
            if (lastQuestionIdRef.current) {
                closeModal();
                lastQuestionIdRef.current = null;
            }

            // Show appropriate toast based on submission status
            if (showToast) {
                const nextQuestionIn = Math.round(secondsUntilNextQuestion());

                if (hasSubmitted) {
                    showToast(`Pick saved. Next question in ~${nextQuestionIn}s`);
                } else {
                    showToast(`You didn't make a pick. Next question in ~${nextQuestionIn}s`);
                }
            }
        }
    }, [phase, closeModal, hasSubmitted, showToast, secondsUntilNextQuestion]);

    // Mark that the user has submitted a pick for this question
    const markSubmitted = useCallback(() => {
        setHasSubmitted(true);
    }, []);

    return {
        markSubmitted
    };
};
