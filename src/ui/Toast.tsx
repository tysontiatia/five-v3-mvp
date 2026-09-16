import React, { useEffect, useState, createContext, useContext, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions } from 'react-native';
import { useTheme } from '@/src/providers/ThemeProvider';

// Toast types
export type ToastType = 'success' | 'error' | 'info' | 'warning';

// Toast data structure
interface ToastData {
    id: string;
    message: string;
    type: ToastType;
    duration?: number;
}

// Toast context
interface ToastContextType {
    showToast: (message: string, type?: ToastType, duration?: number) => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

// Toast provider component
export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [toasts, setToasts] = useState<ToastData[]>([]);
    const theme = useTheme();

    // Show toast function
    const showToast = (
        message: string,
        type: ToastType = 'info',
        duration: number = 3000
    ) => {
        const id = `toast-${Date.now()}`;
        const newToast = { id, message, type, duration };

        setToasts(current => [...current, newToast]);

        // Auto remove after duration
        setTimeout(() => {
            setToasts(current => current.filter(toast => toast.id !== id));
        }, duration);
    };

    return (
        <ToastContext.Provider value={{ showToast }}>
            {children}
            <View style={styles.container}>
                {toasts.map(toast => (
                    <Toast key={toast.id} toast={toast} theme={theme} />
                ))}
            </View>
        </ToastContext.Provider>
    );
};

// Toast component
const Toast: React.FC<{ toast: ToastData, theme: any }> = ({ toast, theme }) => {
    const opacity = useRef(new Animated.Value(0)).current;
    const translateY = useRef(new Animated.Value(20)).current;

    // Get color based on toast type
    const getBackgroundColor = () => {
        switch (toast.type) {
            case 'success': return theme.colors.success;
            case 'error': return theme.colors.error;
            case 'warning': return theme.colors.warning;
            default: return theme.colors.brand;
        }
    };

    useEffect(() => {
        // Animate in
        Animated.parallel([
            Animated.timing(opacity, {
                toValue: 1,
                duration: 300,
                useNativeDriver: true,
            }),
            Animated.timing(translateY, {
                toValue: 0,
                duration: 300,
                useNativeDriver: true,
            }),
        ]).start();

        // Animate out before removal
        const outTimer = setTimeout(() => {
            Animated.parallel([
                Animated.timing(opacity, {
                    toValue: 0,
                    duration: 300,
                    useNativeDriver: true,
                }),
                Animated.timing(translateY, {
                    toValue: -20,
                    duration: 300,
                    useNativeDriver: true,
                }),
            ]).start();
        }, (toast.duration || 3000) - 300);

        return () => clearTimeout(outTimer);
    }, []);

    return (
        <Animated.View
            style={[
                styles.toast,
                {
                    backgroundColor: getBackgroundColor(),
                    opacity,
                    transform: [{ translateY }],
                },
            ]}
        >
            <Text style={styles.text}>{toast.message}</Text>
        </Animated.View>
    );
};

// Hook for using toast
export const useToast = () => {
    const context = useContext(ToastContext);
    if (!context) {
        throw new Error('useToast must be used within a ToastProvider');
    }
    return context;
};

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        bottom: 100,
        left: 0,
        right: 0,
        alignItems: 'center',
    },
    toast: {
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 8,
        marginBottom: 8,
        maxWidth: Dimensions.get('window').width * 0.9,
        minWidth: Dimensions.get('window').width * 0.5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 4,
        elevation: 5,
    },
    text: {
        color: 'white',
        fontSize: 14,
        fontWeight: '600',
        textAlign: 'center',
    },
});
