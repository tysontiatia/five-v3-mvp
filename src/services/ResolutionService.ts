/**
 * ResolutionService
 * 
 * A service to resolve questions with deterministic outcomes.
 * Includes an event system to notify listeners when a question is resolved.
 */

import { Question } from '@/src/types';

type ResultListener = (questionId: string, correctOptionId: string) => void;

class ResolutionServiceClass {
    private forcedOptionId: string | null = null;
    private resultListeners: ResultListener[] = [];

    /**
     * Set a forced outcome for testing
     */
    setForcedCorrectOption(optionId: string | null): void {
        this.forcedOptionId = optionId;
    }

    /**
     * Resolve a question deterministically
     * Uses a hash of the question ID to select an option
     */
    resolve(question: Question): { correctOptionId: string } {
        // If a forced option ID is set, use that
        if (this.forcedOptionId !== null) {
            return { correctOptionId: this.forcedOptionId };
        }

        if (!question.options || question.options.length === 0) {
            throw new Error('Cannot resolve question with no options');
        }

        // Use a hash of the question ID to deterministically select an option
        const hash = this.hashCode(question.id);
        const index = Math.abs(hash) % question.options.length;
        const correctOption = question.options[index];
        
        const correctOptionId = correctOption.id;
        
        // Notify listeners about the result
        this.notifyResultListeners(question.id, correctOptionId);

        return { correctOptionId };
    }

    /**
     * Simple string hash function
     */
    private hashCode(str: string): number {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32bit integer
        }
        return hash;
    }
    
    /**
     * Register a listener for question results
     */
    onResult(listener: ResultListener): () => void {
        this.resultListeners.push(listener);
        return () => {
            this.resultListeners = this.resultListeners.filter(l => l !== listener);
        };
    }
    
    /**
     * Notify all listeners about a question resolution
     */
    private notifyResultListeners(questionId: string, correctOptionId: string): void {
        this.resultListeners.forEach(listener => {
            try {
                listener(questionId, correctOptionId);
            } catch (e) {
                console.error('Error in resolution listener:', e);
            }
        });
    }
}

// Export a singleton instance
export const ResolutionService = new ResolutionServiceClass();

// Also export the class for testing
export { ResolutionServiceClass };
