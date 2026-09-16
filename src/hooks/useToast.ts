import { useToast as useToastFromUI, ToastType } from '@/src/ui/Toast';

/**
 * Hook for displaying toast messages
 * Wraps the UI toast for easier importing
 */
export const useToast = () => {
    const { showToast } = useToastFromUI();

    return {
        showToast,
        showSuccess: (message: string, duration?: number) =>
            showToast(message, 'success', duration),
        showError: (message: string, duration?: number) =>
            showToast(message, 'error', duration),
        showWarning: (message: string, duration?: number) =>
            showToast(message, 'warning', duration),
        showInfo: (message: string, duration?: number) =>
            showToast(message, 'info', duration),
    };
};
