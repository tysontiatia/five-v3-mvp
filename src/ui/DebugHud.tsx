/**
 * Debug HUD for game engine state
 * Only visible in development mode
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useGameTiming } from '@/src/hooks/useGameTiming';
import { useStore } from '@/src/state/store';
import { formatTimestamp } from '@/src/utils/now';

export const DebugHud = () => {
    // Only render in development mode
    if (!__DEV__) return null;

    const {
        phase,
        secondsLeft,
        engineState,
        activeQuestionId,
        questionVersion,
        debugForceNextPhase,
        isActiveInGame,
        canPick
    } = useGameTiming();

    const {
        games,
        currentGameId,
        updateGameStatus
    } = useStore();

    const now = Date.now();
    const timeToPhaseEnd = engineState?.endsAtMs ? engineState.endsAtMs - now : 0;

    // Debug actions
    const forceNextPhase = () => {
        console.log('DEBUG: Forcing next phase');
        debugForceNextPhase();
    };

    const toggleGameStatus = () => {
        if (!currentGameId) return;

        const currentGame = games.find(g => g.id === currentGameId);
        if (!currentGame) return;

        const newStatus = currentGame.status === 'live' ? 'final' : 'live';
        console.log(`DEBUG: Setting game ${currentGameId} status to ${newStatus}`);
        updateGameStatus(currentGameId, newStatus);
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>🛠️ DEBUG HUD</Text>

            <View style={styles.row}>
                <Text style={styles.label}>Phase:</Text>
                <Text style={[
                    styles.value,
                    styles.phase,
                    getPhaseStyle(phase)
                ]}>{phase || 'unknown'}</Text>
            </View>

            <View style={styles.row}>
                <Text style={styles.label}>Time left:</Text>
                <Text style={styles.value}>{secondsLeft}s ({(timeToPhaseEnd / 1000).toFixed(1)}s)</Text>
            </View>

            <View style={styles.row}>
                <Text style={styles.label}>Question ver:</Text>
                <Text style={styles.value} testID="question-version">{questionVersion}</Text>
            </View>

            <View style={styles.row}>
                <Text style={styles.label}>Active Q:</Text>
                <Text style={styles.value} numberOfLines={1} ellipsizeMode="middle">
                    {activeQuestionId ? activeQuestionId.substring(0, 8) + '...' : 'none'}
                </Text>
            </View>

            <View style={styles.row}>
                <Text style={styles.label}>Ends at:</Text>
                <Text style={styles.value}>
                    {engineState?.endsAtMs ? formatTimestamp(engineState.endsAtMs) : 'unknown'}
                </Text>
            </View>

            <View style={styles.row}>
                <Text style={styles.label}>Now:</Text>
                <Text style={styles.value}>
                    {formatTimestamp(now)}
                </Text>
            </View>

            <View style={styles.row}>
                <Text style={styles.label}>Iteration:</Text>
                <Text style={styles.value}>{engineState?.iteration || 0}</Text>
            </View>

            <View style={styles.row}>
                <Text style={styles.label}>Can Pick:</Text>
                <Text style={styles.value}>{String(canPick())}</Text>
            </View>

            <View style={styles.row}>
                <Text style={styles.label}>Game Status:</Text>
                <Text style={styles.value}>
                    {currentGameId ? games.find(g => g.id === currentGameId)?.status || 'none' : 'none'}
                </Text>
            </View>

            <View style={styles.row}>
                <Text style={styles.label}>Game ID:</Text>
                <Text style={styles.value} testID="current-game-id">
                    {currentGameId || 'none'}
                </Text>
            </View>

            {/* Debug action buttons */}
            <View style={styles.actionContainer}>
                <TouchableOpacity
                    style={styles.actionButton}
                    onPress={forceNextPhase}
                    disabled={!isActiveInGame}
                >
                    <Text style={styles.actionButtonText}>Force Next Phase</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.actionButton}
                    onPress={toggleGameStatus}
                    disabled={!currentGameId}
                >
                    <Text style={styles.actionButtonText}>
                        {currentGameId && games.find(g => g.id === currentGameId)?.status === 'live'
                            ? 'End Game'
                            : 'Make Game Live'
                        }
                    </Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

// Helper to get phase-specific style
const getPhaseStyle = (phase?: string) => {
    if (!phase) return {};

    const phaseColors: Record<string, object> = {
        'WaitingForNextQuestion': { color: '#9ca3af' },
        'QuestionOpen': { color: '#10b981' },
        'QuestionLocked': { color: '#f59e0b' },
        'Resolving': { color: '#3b82f6' },
        'Intermission': { color: '#8b5cf6' }
    };

    return phaseColors[phase] || {};
};

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        bottom: 40,
        right: 10,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        padding: 10,
        borderRadius: 8,
        width: 200,
        zIndex: 9999,
    },
    title: {
        color: '#ffffff',
        fontSize: 12,
        fontWeight: 'bold',
        marginBottom: 5,
        textAlign: 'center',
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginVertical: 2,
    },
    label: {
        color: '#9ca3af',
        fontSize: 10,
        fontWeight: 'bold',
    },
    value: {
        color: '#ffffff',
        fontSize: 10,
        fontFamily: 'monospace',
    },
    phase: {
        fontWeight: 'bold',
        fontSize: 11,
    },
    actionContainer: {
        marginTop: 8,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255, 255, 255, 0.2)',
        paddingTop: 8,
    },
    actionButton: {
        backgroundColor: 'rgba(59, 130, 246, 0.8)',
        padding: 6,
        borderRadius: 4,
        marginVertical: 4,
        alignItems: 'center',
    },
    actionButtonText: {
        color: '#ffffff',
        fontSize: 10,
        fontWeight: 'bold',
    }
});
