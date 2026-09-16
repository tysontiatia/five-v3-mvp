/**
 * Phase entry tracking utilities
 * 
 * These utilities help prevent duplicate side effects when a phase is entered multiple times
 * due to timing issues, race conditions, or other edge cases.
 */

// In-memory cache of phase entries we've already processed
const processedPhaseEntries: Record<string, boolean> = {};

/**
 * Creates a unique key for a phase entry based on game ID, iteration, and phase
 */
export function createPhaseEntryKey(gameId: string, iteration: number, phase: string): string {
    return `${gameId}:${iteration}:${phase}`;
}

/**
 * Checks if a phase entry has already been processed
 * 
 * @param gameId - ID of the current game
 * @param iteration - Current game iteration
 * @param phase - Phase name
 * @returns True if this phase entry has already been processed
 */
export function hasProcessedPhaseEntry(gameId: string, iteration: number, phase: string): boolean {
    const key = createPhaseEntryKey(gameId, iteration, phase);
    return !!processedPhaseEntries[key];
}

/**
 * Marks a phase entry as processed
 * 
 * @param gameId - ID of the current game
 * @param iteration - Current game iteration
 * @param phase - Phase name
 */
export function markPhaseEntryProcessed(gameId: string, iteration: number, phase: string): void {
    const key = createPhaseEntryKey(gameId, iteration, phase);
    processedPhaseEntries[key] = true;

    // Cleanup old entries after we accumulate too many
    // This prevents memory leaks in long-running sessions
    const keys = Object.keys(processedPhaseEntries);
    if (keys.length > 1000) {
        // Keep only the 500 most recent entries
        const keysToDelete = keys.slice(0, keys.length - 500);
        keysToDelete.forEach(k => delete processedPhaseEntries[k]);
    }
}

/**
 * Resets all tracked phase entries
 * Useful for testing or when changing games
 */
export function resetPhaseEntryTracking(): void {
    Object.keys(processedPhaseEntries).forEach(key => {
        delete processedPhaseEntries[key];
    });
}
