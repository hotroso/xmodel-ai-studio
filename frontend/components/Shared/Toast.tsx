import React, { useEffect } from 'react';
import { CloseIcon, ErrorIcon } from './Icons';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
    id: string;
    message: string;
    type: ToastType;
}

interface ToastProps {
    toast: ToastItem;
    onClose: (id: string) => void;
}

const SuccessIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
    </svg>
);

const InfoIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
);

export const Toast: React.FC<ToastProps> = ({ toast, onClose }) => {
    useEffect(() => {
        const timer = setTimeout(() => {
            onClose(toast.id);
        }, 3000);
        return () => clearTimeout(timer);
    }, [toast.id, onClose]);

    const getIcon = () => {
        switch (toast.type) {
            case 'success': return <SuccessIcon />;
            case 'error': return <ErrorIcon className="w-5 h-5 text-red-500" />;
            default: return <InfoIcon />;
        }
    };

    const getColors = () => {
        switch (toast.type) {
            case 'success': return 'bg-gray-800 border-green-500/30';
            case 'error': return 'bg-gray-800 border-red-500/30';
            default: return 'bg-gray-800 border-blue-500/30';
        }
    };

    return (
        <div className={`flex items-center gap-3 p-3 rounded-xl border shadow-xl backdrop-blur-md animate-in slide-in-from-right-full duration-300 pointer-events-auto min-w-[240px] max-w-sm ${getColors()}`}>
            <div className="shrink-0">{getIcon()}</div>
            <p className="flex-1 text-sm text-gray-200">{toast.message}</p>
            <button onClick={() => onClose(toast.id)} className="text-gray-500 hover:text-white transition-colors">
                <CloseIcon className="w-4 h-4" />
            </button>
        </div>
    );
};
