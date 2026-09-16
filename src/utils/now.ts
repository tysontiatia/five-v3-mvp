/**
 * Time utility that centralizes all timestamp access
 * 
 * This allows us to:
 * 1. Easily mock time in tests
 * 2. Apply clock offset for server sync
 * 3. Add future timing features in one place
 */

/**
 * Returns the current timestamp in milliseconds, optionally adjusted by a clock offset
 */
export function now(clockOffsetMs: number = 0): number {
    return Date.now() + clockOffsetMs;
}

/**
 * Calculates the time remaining until a target timestamp.
 * 
 * @param targetMs - Target timestamp in milliseconds
 * @param clockOffsetMs - Optional offset in milliseconds (default: 0)
 * @returns Time remaining in milliseconds (can be negative if target is in the past)
 */
export function timeRemaining(targetMs: number, clockOffsetMs: number = 0): number {
    return targetMs - now(clockOffsetMs);
}

/**
 * Checks if the current time has passed a target timestamp.
 * 
 * @param targetMs - Target timestamp in milliseconds
 * @param clockOffsetMs - Optional offset in milliseconds (default: 0)
 * @returns True if the current time has passed or equals the target time
 */
export function hasTimePassed(targetMs: number, clockOffsetMs: number = 0): boolean {
    return now(clockOffsetMs) >= targetMs;
}

/**
 * Formats a timestamp for debugging display
 * 
 * @param timestamp - Timestamp in milliseconds
 * @returns Formatted timestamp string (HH:MM:SS.mmm)
 */
export function formatTimestamp(timestamp: number): string {
    return new Date(timestamp).toISOString().substring(11, 23);
}
