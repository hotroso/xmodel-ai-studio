import React, { useState, useEffect } from 'react';
import { GeneratedImage, Outfit } from '../../types';
import { InfoIcon } from '../Shared/Icons';
import { persistenceService } from '../../services/persistenceService';

interface ImagePreviewModalProps {
    image: GeneratedImage;
    sceneName: string;
    onClose: () => void;
    onSetIdentity: (url: string) => void;
    onNext?: () => void;
    onPrev?: () => void;
    hasNext?: boolean;
    hasPrev?: boolean;
}

export const ImagePreviewModal: React.FC<ImagePreviewModalProps> = ({
    image,
    sceneName,
    onClose,
    onSetIdentity,
    onNext,
    onPrev,
    hasNext,
    hasPrev
}) => {
    const [showInfo, setShowInfo] = useState(false);
    const [outfit, setOutfit] = useState<Outfit | null>(null);
    const [touchStart, setTouchStart] = useState<number | null>(null);
    const [touchEnd, setTouchEnd] = useState<number | null>(null);

    if (!image) return null;

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'ArrowLeft' && onPrev && hasPrev) onPrev();
            if (e.key === 'ArrowRight' && onNext && hasNext) onNext();
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onNext, onPrev, hasNext, hasPrev, onClose]);

    const handleTouchStart = (e: React.TouchEvent) => {
        setTouchEnd(null);
        setTouchStart(e.targetTouches[0].clientX);
    };

    const handleTouchMove = (e: React.TouchEvent) => {
        setTouchEnd(e.targetTouches[0].clientX);
    };

    const handleTouchEnd = () => {
        if (!touchStart || !touchEnd) return;
        const distance = touchStart - touchEnd;
        const isLeftSwipe = distance > 50;
        const isRightSwipe = distance < -50;

        if (isLeftSwipe && onNext && hasNext) onNext();
        if (isRightSwipe && onPrev && hasPrev) onPrev();
    };

    useEffect(() => {
        const loadOutfit = async () => {
            if (image.outfit_id) {
                const outfits = await persistenceService.loadOutfits();
                const found = outfits.find(o => o.id === image.outfit_id);
                if (found) setOutfit(found);
            }
        };
        loadOutfit();
    }, [image.outfit_id]);

    return (
        <div className="fixed inset-0 z-[60] bg-black/98 backdrop-blur-2xl flex items-center justify-center p-4" onClick={onClose}>
            <div className="max-w-4xl w-full flex flex-col gap-6 relative" onClick={e => e.stopPropagation()}>
                <div className="relative group flex items-center justify-center">
                    {/* Navigation Buttons */}
                    {hasPrev && onPrev && (
                        <button
                            onClick={(e) => { e.stopPropagation(); onPrev(); }}
                            className="absolute left-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/80 text-white p-3 rounded-full transition-all z-10 backdrop-blur-sm"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                        </button>
                    )}

                    {hasNext && onNext && (
                        <button
                            onClick={(e) => { e.stopPropagation(); onNext(); }}
                            className="absolute right-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/80 text-white p-3 rounded-full transition-all z-10 backdrop-blur-sm"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                        </button>
                    )}

                    <img
                        src={image.url}
                        className="w-full max-h-[80vh] object-contain rounded-3xl shadow-2xl border border-white/5"
                        onTouchStart={handleTouchStart}
                        onTouchMove={handleTouchMove}
                        onTouchEnd={handleTouchEnd}
                    />

                    {/* Info Overlay */}
                    {showInfo && (
                        <div className="absolute top-4 left-4 bg-black/80 backdrop-blur-md text-white p-4 rounded-xl border border-white/10 max-w-xs animate-in fade-in slide-in-from-left-4 duration-200">
                            <h4 className="font-bold text-teal-400 mb-2 uppercase text-xs tracking-widest">Image Details</h4>
                            <div className="space-y-2 text-sm">
                                <div>
                                    <span className="text-gray-400 block text-xs">Scene</span>
                                    <span className="font-semibold">{sceneName}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-xs">Shot Type</span>
                                    <span className="font-semibold">{image.shot_name || 'N/A'}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-xs">Outfit</span>
                                    {outfit ? (
                                        <div>
                                            <span className="font-semibold block">{outfit.name}</span>
                                            <span className="text-xs text-gray-500">{outfit.description}</span>
                                        </div>
                                    ) : (
                                        <span className="text-gray-500 italic">
                                            {image.outfit_id ? 'Loading...' : 'None'}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    <button
                        onClick={() => setShowInfo(!showInfo)}
                        className={`absolute top-4 right-4 p-2 rounded-full transition-all ${showInfo ? 'bg-teal-600 text-white' : 'bg-black/50 text-white hover:bg-black/80'}`}
                        title="Toggle Info"
                    >
                        <InfoIcon className="w-5 h-5" />
                    </button>
                </div>

                <div className="flex flex-col md:flex-row items-center justify-between gap-6 bg-gray-900/80 p-6 rounded-3xl border border-white/10">
                    <div className="text-white font-bold">{sceneName}</div>
                    <div className="flex gap-4">
                        <button onClick={() => { onSetIdentity(image.url); onClose(); }} className="bg-teal-600 hover:bg-teal-500 text-white px-6 py-3 rounded-2xl font-bold uppercase text-xs tracking-widest transition-all">Set Identity</button>
                        <button onClick={onClose} className="text-gray-400 hover:text-white uppercase font-bold text-xs px-4">Close</button>
                    </div>
                </div>
            </div>
        </div>
    );
};
