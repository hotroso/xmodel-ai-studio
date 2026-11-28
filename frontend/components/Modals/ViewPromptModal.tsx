import React, { useState } from 'react';
import { CloseIcon } from '../Shared/Icons';

interface ViewPromptModalProps {
    data: { title: string; text: string };
    onClose: () => void;
}

export const ViewPromptModal: React.FC<ViewPromptModalProps> = ({ data, onClose }) => {
    const [copyFeedback, setCopyFeedback] = useState(false);

    const copyToClipboard = async (text: string) => {
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(text);
            } else {
                const textArea = document.createElement("textarea");
                textArea.value = text;
                textArea.style.position = "fixed";
                textArea.style.left = "-9999px";
                textArea.style.top = "0";
                document.body.appendChild(textArea);
                textArea.focus();
                textArea.select();
                document.execCommand('copy');
                textArea.remove();
            }
            setCopyFeedback(true);
            setTimeout(() => setCopyFeedback(false), 2000);
        } catch (err) {
            console.error('Failed to copy: ', err);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-gray-800 border border-white/10 w-full max-w-2xl rounded-[2.5rem] overflow-hidden shadow-2xl flex flex-col" onClick={e => e.stopPropagation()}>
                <div className="p-6 border-b border-white/5 flex justify-between items-center">
                    <div><h3 className="text-xl font-bold text-white mb-1">Generated Prompt</h3><p className="text-[10px] text-gray-400 uppercase tracking-widest">{data.title}</p></div>
                    <button onClick={onClose} className="text-gray-500 hover:text-white bg-white/5 p-2 rounded-xl"><CloseIcon className="w-6 h-6" /></button>
                </div>
                <div className="p-6 flex-1">
                    <div className="relative group">
                        <textarea readOnly value={data.text} className="w-full bg-gray-900 border border-gray-700 rounded-2xl p-4 text-sm text-gray-300 h-64 focus:ring-2 focus:ring-teal-500 outline-none leading-relaxed font-mono resize-none" />
                        <button onClick={() => copyToClipboard(data.text)} className={`absolute top-4 right-4 px-4 py-2 rounded-lg text-xs font-bold uppercase transition-all ${copyFeedback ? 'bg-green-600 text-white' : 'bg-teal-600/20 text-teal-400 hover:bg-teal-600'}`}>{copyFeedback ? 'Copied!' : 'Copy'}</button>
                    </div>
                </div>
            </div>
        </div>
    );
};
