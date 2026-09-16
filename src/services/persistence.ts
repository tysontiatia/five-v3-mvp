/**
 * Persistence service for storing and retrieving data from AsyncStorage
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Pick } from '@/src/types';

// Storage keys
const KEYS = {
    PICKS: 'five-game-picks',
    USER_DATA: 'five-game-user',
};

// Types
interface UserData {
    coins: number;
    streak: number;
    bestStreak: number;
}

/**
 * Save user picks to AsyncStorage
 */
export const savePicks = async (picksByGame: Record<string, Pick[]>): Promise<void> => {
    try {
        const jsonValue = JSON.stringify(picksByGame);
        await AsyncStorage.setItem(KEYS.PICKS, jsonValue);
    } catch (error) {
        console.error('Error saving picks:', error);
    }
};

/**
 * Load user picks from AsyncStorage
 */
export const loadPicks = async (): Promise<Record<string, Pick[]> | null> => {
    try {
        const jsonValue = await AsyncStorage.getItem(KEYS.PICKS);
        return jsonValue !== null ? JSON.parse(jsonValue) : null;
    } catch (error) {
        console.error('Error loading picks:', error);
        return null;
    }
};

/**
 * Save user data to AsyncStorage
 */
export const saveUserData = async (userData: UserData): Promise<void> => {
    try {
        const jsonValue = JSON.stringify(userData);
        await AsyncStorage.setItem(KEYS.USER_DATA, jsonValue);
    } catch (error) {
        console.error('Error saving user data:', error);
    }
};

/**
 * Load user data from AsyncStorage
 */
export const loadUserData = async (): Promise<UserData | null> => {
    try {
        const jsonValue = await AsyncStorage.getItem(KEYS.USER_DATA);
        return jsonValue !== null ? JSON.parse(jsonValue) : null;
    } catch (error) {
        console.error('Error loading user data:', error);
        return null;
    }
};

/**
 * Clear all stored data (for debugging/testing)
 */
export const clearAllData = async (): Promise<void> => {
    try {
        await AsyncStorage.removeItem(KEYS.PICKS);
        await AsyncStorage.removeItem(KEYS.USER_DATA);
    } catch (error) {
        console.error('Error clearing data:', error);
    }
};
