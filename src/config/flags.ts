/**
 * Feature and behavior flags
 */

/**
 * When true, the app will use absolute timestamps for timing
 * This prevents drift in the game loop and ensures accurate phase transitions
 */
export const USE_ABSOLUTE_TIMERS = true;

/**
 * When true, haptic feedback will be enabled for game events
 */
export const ENABLE_HAPTICS = true;

/**
 * When true, analytics events will be tracked
 */
export const ENABLE_ANALYTICS = false;

/**
 * When true, the engine will attempt to recover from invariant violations
 * rather than getting stuck in an invalid state
 */
export const ENGINE_SAFE_MODE = true;

/**
 * Interval between game state processing ticks in milliseconds
 * Lower values give smoother countdowns but more CPU usage
 * Higher values are more efficient but less smooth
 */
export const TICK_INTERVAL_MS = 250; // 250ms is a good balance between smoothness and efficiency
