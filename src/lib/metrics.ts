/**
 * Metrics Service
 * 
 * Provides telemetry functions for tracking game events. This is a minimal implementation
 * that can be expanded later to connect to an actual analytics service.
 * 
 * All functions are no-ops when ENABLE_ANALYTICS flag is set to false.
 */

import { ENABLE_ANALYTICS } from '@/src/config/flags';

// Define a simple metrics logger to avoid duplicate logs in a session
class MetricsLogger {
    private sentEvents: Record<string, number> = {};
    private throttleTimers: Record<string, ReturnType<typeof setTimeout>> = {};
    private MAX_OCCURRENCES = 3; // Log at most 3 times per event type in DEV

    /**
     * Log a metric event
     * 
     * @param eventName - Name of the event
     * @param payload - Event data payload
     * @param throttleMs - Optional throttle duration in ms
     * @returns True if the event was logged, false if it was throttled/skipped
     */
    log(eventName: string, payload?: any, throttleMs = 1000): boolean {
        // Skip if analytics are disabled
        if (!ENABLE_ANALYTICS) return false;

        // Create an event key
        const eventKey = `${eventName}-${JSON.stringify(payload || {})}`;

        // Check if we've sent this exact event too many times
        if (this.sentEvents[eventKey] && this.sentEvents[eventKey] >= this.MAX_OCCURRENCES) {
            // Only in development, we log "event throttled" once
            if (__DEV__ && this.sentEvents[eventKey] === this.MAX_OCCURRENCES) {
                console.log(`[Metrics] Throttled: ${eventName} (sent ${this.MAX_OCCURRENCES} times)`);
                this.sentEvents[eventKey]++;
            }
            return false;
        }

        // Check if this event type is being throttled
        const throttleKey = eventName;
        if (this.throttleTimers[throttleKey]) {
            return false;
        }

        // Log the event
        if (__DEV__) {
            console.log(`[Metrics] ${eventName}`, payload || {});
        }

        // In a real implementation, this would send to an analytics service
        // sendToAnalyticsService(eventName, payload);

        // Track that we've sent this event
        this.sentEvents[eventKey] = (this.sentEvents[eventKey] || 0) + 1;

        // Set up throttling for this event type
        if (throttleMs > 0) {
            this.throttleTimers[throttleKey] = setTimeout(() => {
                delete this.throttleTimers[throttleKey];
            }, throttleMs);
        }

        return true;
    }
}

// Create a singleton instance
const metricsLogger = new MetricsLogger();

// Event types for consistency
export enum MetricEvent {
    PHASE_CHANGE = 'phase_change',
    QUESTION_SHOWN = 'question_shown',
    PICK_SUBMITTED = 'pick_submitted',
    QUESTION_RESOLVED = 'question_resolved',
    INVARIANT_VIOLATION = 'invariant_violation',
    ENGINE_RESET = 'engine_reset',
}

/**
 * Track phase changes in the game cycle
 */
export function trackPhaseChange({
    phase,
    prevPhase,
    atMs,
    questionId,
}: {
    phase: string;
    prevPhase: string;
    atMs: number;
    questionId?: string;
}): void {
    metricsLogger.log(
        MetricEvent.PHASE_CHANGE,
        {
            from: prevPhase,
            to: phase,
            timestamp: atMs,
            questionId,
        }
    );
}

/**
 * Track when a question is shown to the user
 */
export function trackQuestionShown({
    questionId,
    category,
    difficulty,
}: {
    questionId: string;
    category?: string;
    difficulty?: number;
}): void {
    metricsLogger.log(
        MetricEvent.QUESTION_SHOWN,
        {
            questionId,
            category,
            difficulty,
        }
    );
}

/**
 * Track when a user submits a pick
 */
export function trackPickSubmitted({
    questionId,
    optionId,
    onTime,
    remainingMs,
}: {
    questionId: string;
    optionId: string;
    onTime: boolean;
    remainingMs: number;
}): void {
    metricsLogger.log(
        MetricEvent.PICK_SUBMITTED,
        {
            questionId,
            optionId,
            onTime,
            remainingMs,
        }
    );
}

/**
 * Track when a question is resolved
 */
export function trackQuestionResolved({
    questionId,
    correctOptionId,
    resolveLatencyMs,
}: {
    questionId: string;
    correctOptionId: string;
    resolveLatencyMs?: number;
}): void {
    metricsLogger.log(
        MetricEvent.QUESTION_RESOLVED,
        {
            questionId,
            correctOptionId,
            resolveLatencyMs,
        }
    );
}

/**
 * Track when an invariant violation occurs
 */
export function trackInvariantViolation({
    message,
    context,
}: {
    message: string;
    context?: Record<string, any>;
}): void {
    metricsLogger.log(
        MetricEvent.INVARIANT_VIOLATION,
        {
            message,
            context,
        },
        0 // Don't throttle invariant violations
    );
}

/**
 * Track when the game engine is reset
 */
export function trackEngineReset({
    reason,
    from,
    context,
}: {
    reason: string;
    from: string;
    context?: Record<string, any>;
}): void {
    metricsLogger.log(
        MetricEvent.ENGINE_RESET,
        {
            reason,
            from,
            context,
        },
        0 // Don't throttle engine resets
    );
}
