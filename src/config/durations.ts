/**
 * Game cycle timing durations
 * All values are in seconds
 */

// Development durations (shorter for testing)
export const DEV = {
    // The interval between new questions
    NEW_QUESTION_INTERVAL: 30,
    // Time window for user to make a pick
    PICK_WINDOW: 15,
    // Buffer time when question is locked before resolution
    LOCK_BUFFER: 5,
    // Time to show resolution before next cycle
    RESOLVE_WINDOW: 5,
    // Intermission period between resolve and next question
    INTERMISSION: 5
};

// Production durations (actual gameplay values)
export const PROD = {
    NEW_QUESTION_INTERVAL: 300, // 5 minutes between questions
    PICK_WINDOW: 30,           // 30 seconds to pick
    LOCK_BUFFER: 10,           // 10 seconds locked state
    RESOLVE_WINDOW: 10,        // 10 seconds to show resolution
    INTERMISSION: 10           // 10 seconds intermission
};

// Set which environment to use
// In a real app, this would be determined by NODE_ENV or similar
const IS_PRODUCTION = false;

// Export the active durations
export const DURATIONS = IS_PRODUCTION ? PROD : DEV;

// Calculate the full cycle duration
export const FULL_CYCLE_DURATION =
    DURATIONS.PICK_WINDOW +
    DURATIONS.LOCK_BUFFER +
    DURATIONS.RESOLVE_WINDOW +
    DURATIONS.INTERMISSION;
