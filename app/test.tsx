import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/src/providers/ThemeProvider';

/**
 * Test Screen
 * This is a test screen to demonstrate file-based routing in Expo Router
 */
export default function TestScreen() {
    const theme = useTheme();

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
            <View style={styles.content}>
                <Text style={[theme.typography.h1, { color: theme.colors.textPrimary }]}>Test Page</Text>
                <Text style={[theme.typography.body, { color: theme.colors.textSecondary, marginTop: 8 }]}>
                    This is a test page to demonstrate file-based routing in Expo Router.
                </Text>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    content: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
    },
});