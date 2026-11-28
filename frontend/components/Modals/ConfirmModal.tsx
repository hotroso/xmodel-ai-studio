import React from 'react';

interface ConfirmModalProps {
    title: string;
    message: string;
    onConfirm: () => void;
    onCancel: () => void;
    confirmText?: string;
    cancelText?: string;
    isDanger?: boolean;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
    title, message, onConfirm, onCancel,
    confirmText = 'Confirm', cancelText = 'Cancel',
    isDanger = false
}) => {
    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className="bg-gray-800 border border-gray-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="p-6">
                    <h3 className="text-xl font-bold text-white mb-2">{title}</h3>
                    <p className="text-gray-300 text-sm leading-relaxed">{message}</p>
                </div>
                <div className="bg-gray-900/50 p-4 flex gap-3 justify-end border-t border-gray-700">
                    <button
                        onClick={onCancel}
                        className="px-4 py-2 rounded-lg text-sm font-bold text-gray-400 hover:bg-gray-800 transition-all"
                    >
                        {cancelText}
                    </button>
                    <button
                        onClick={onConfirm}
                        className={`px-4 py-2 rounded-lg text-sm font-bold text-white shadow-lg transition-all ${isDanger
                                ? 'bg-red-600 hover:bg-red-500 shadow-red-900/20'
                                : 'bg-teal-600 hover:bg-teal-500 shadow-teal-900/20'
                            }`}
                    >
                        {confirmText}
                    </button>
                </div>
            </div>
        </div>
    );
};
