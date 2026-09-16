/**
 * Invariant assertion function
 * 
 * Use this to enforce invariants in the codebase. In development mode, this will throw
 * an error with a detailed message. In production, it will log a warning but allow
 * execution to continue to prevent crashes in production.
 * 
 * @param condition - The condition to check
 * @param message - Error message or function that returns an error message
 * @param context - Optional context data for logging/recovery
 * @throws Error in development mode if the condition is false
 */
import { trackInvariantViolation } from '@/src/lib/metrics';
import { ENGINE_SAFE_MODE } from '@/src/config/flags';

// Track when an invariant has been violated in this session to avoid spam
const violatedInvariants = new Set<string>();

/**
 * Recovery handlers that can be registered to handle specific invariant failures
 */
type RecoveryHandler = (message: string, context?: any) => void;
const recoveryHandlers: Record<string, RecoveryHandler> = {};

/**
 * Register a recovery handler for a specific invariant
 */
export function registerInvariantRecoveryHandler(
    pattern: string,
    handler: RecoveryHandler
): void {
    recoveryHandlers[pattern] = handler;
}

/**
 * Remove a recovery handler
 */
export function unregisterInvariantRecoveryHandler(pattern: string): void {
    delete recoveryHandlers[pattern];
}

/**
 * Find a recovery handler that matches the error message
 */
function findRecoveryHandler(message: string): RecoveryHandler | undefined {
    for (const [pattern, handler] of Object.entries(recoveryHandlers)) {
        if (message.includes(pattern)) {
            return handler;
        }
    }
    return undefined;
}

export function invariant(
    condition: boolean,
    message: string | (() => string),
    context?: any
): asserts condition {
    if (condition) {
        return;
    }

    const errorMessage = typeof message === 'function' ? message() : message;
    const fullMessage = `Invariant violation: ${errorMessage}`;

    // In development, throw an error to help with debugging
    if (__DEV__) {
        throw new Error(fullMessage);
    }

    // In production, log the error but don't crash
    console.error(fullMessage);

    // Track the invariant violation (once per message)
    if (!violatedInvariants.has(errorMessage)) {
        trackInvariantViolation({
            message: errorMessage,
            context
        });
        violatedInvariants.add(errorMessage);
    }

    // If safe mode is enabled, try to recover
    if (ENGINE_SAFE_MODE) {
        const recoveryHandler = findRecoveryHandler(errorMessage);
        if (recoveryHandler) {
            console.log(`[SafeMode] Attempting recovery for: ${errorMessage}`);
            try {
                recoveryHandler(errorMessage, context);
            } catch (e) {
                console.error('[SafeMode] Recovery handler failed:', e);
            }
        }
    }
}
