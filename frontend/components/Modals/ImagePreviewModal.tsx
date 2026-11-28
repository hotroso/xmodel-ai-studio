import React from 'react';

interface ImagePreviewModalProps {
    data: { url: string; sceneName: string };
    onClose: () => void;
    onSetIdentity: (url: string) => void;
}

export const ImagePreviewModal: React.FC<ImagePreviewModalProps> = ({ data, onClose, onSetIdentity }) => {
    return (
        <div className="fixed inset-0 z-[60] bg-black/98 backdrop-blur-2xl flex items-center justify-center p-4" onClick={onClose}>
            <div className="max-w-4xl w-full flex flex-col gap-6" onClick={e => e.stopPropagation()}>
                <img src={data.url} className="w-full max-h-[80vh] object-contain rounded-3xl shadow-2xl border border-white/5" />
                <div className="flex flex-col md:flex-row items-center justify-between gap-6 bg-gray-900/80 p-6 rounded-3xl border border-white/10">
                    <div className="text-white font-bold">{data.sceneName}</div>
                    <div className="flex gap-4">
                        <button onClick={() => { onSetIdentity(data.url); onClose(); }} className="bg-teal-600 hover:bg-teal-500 text-white px-6 py-3 rounded-2xl font-bold uppercase text-xs tracking-widest transition-all">Set Identity</button>
                        <button onClick={onClose} className="text-gray-400 hover:text-white uppercase font-bold text-xs px-4">Close</button>
                    </div>
                </div>
            </div>
        </div>
    );
};
