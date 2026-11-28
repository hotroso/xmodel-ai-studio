import React, { useState, useEffect } from 'react';
import { Scene, ShotBundle, Outfit } from '../../types';
import { CloseIcon} from '../Shared/Icons';
import { persistenceService } from '../../services/persistenceService';
import { SearchableSelect } from '../Shared/SearchableSelect';

interface SceneGenerateModalProps {
    isOpen: boolean;
    onClose: () => void;
    scene: Scene;
    shotBundles: ShotBundle[];
    onConfirmGenerateByScene: (bundleId: string, outfitId: string) => void;
    selectedBundleId: string;
    setSelectedBundleId: (id: string) => void;
    selectedOutfitId: string;
    setSelectedOutfitId: (id: string) => void;
}

const getThumbnailUrl = (originalUrl: string): string => {
    return originalUrl.replace(/(\.\w+)$/, '_thumb$1');
};

export const SceneGenerateModal: React.FC<SceneGenerateModalProps> = ({
    isOpen,
    onClose,
    scene,
    shotBundles,
    onConfirmGenerateByScene,
    selectedBundleId,
    setSelectedBundleId,
    selectedOutfitId,
    setSelectedOutfitId
}) => {
    const [outfits, setOutfits] = useState<Outfit[]>([]);
    const [thumbnails, setThumbnails] = useState<Record<string, string>>({});

    useEffect(() => {
        if (isOpen) {
            const fetchData = async () => {
                const loaded = await persistenceService.loadOutfits();
                setOutfits(loaded);
                const { bundles: bundleThumbs, outfits: outfitThumbs, scenes: sceneThumbs } = await persistenceService.getAllThumbnails();
                setThumbnails({ ...bundleThumbs, ...outfitThumbs, ...sceneThumbs });
            };
            fetchData().then(() => {
                console.log(`all thumb loaded`)
            });
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const handleConfirmGenerateByScene = () => {
        if (!selectedBundleId) {
            return;
        }
        onConfirmGenerateByScene(selectedBundleId, selectedOutfitId);
        onClose();
    };

    const selectedBundle = shotBundles.find(b => b.id === selectedBundleId);
    const totalTasks = selectedBundle ? selectedBundle.shots.length : 0;

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[70] p-4 animate-in fade-in duration-200">
            <div className="bg-gray-800 rounded-3xl border border-gray-700 w-full max-w-lg flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-gray-700 bg-gray-800 shrink-0">
                    <div>
                        <h2 className="text-xl font-bold text-white">Generate Scene</h2>
                        <p className="text-gray-400 text-sm mt-1">
                            <span className="text-teal-400 font-bold">{scene.name}</span>
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-xl transition-all"
                    >
                        <CloseIcon className="w-5 h-5" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-6 space-y-6">
                    {/* Shot Bundle Selection */}
                    <div className="space-y-2">
                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest">
                            Select Shot Bundle
                        </label>
                        <SearchableSelect
                            options={[...shotBundles].sort((a, b) => a.name.localeCompare(b.name)).map(b => ({
                                label: b.name,
                                value: b.id,
                                subLabel: `${b.shots?.length || 0} shots`,
                                thumbnail: thumbnails[b.id] ? getThumbnailUrl(thumbnails[b.id]) : undefined,
                                fallbackImage: thumbnails[b.id]
                            }))}
                            value={selectedBundleId}
                            onChange={setSelectedBundleId}
                            placeholder="Choose a shot bundle..."
                        />
                    </div>

                    {/* Outfit Selection */}
                    <div className="space-y-2">
                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest">
                            Select Outfit
                        </label>
                        <SearchableSelect
                            options={[
                                { label: 'Use Scene Default', value: '', subLabel: 'No override' },
                                ...[...outfits].sort((a, b) => a.name.localeCompare(b.name)).map(o => ({
                                    label: o.name,
                                    value: o.id,
                                    subLabel: o.tags?.join(', ') || '',
                                    thumbnail: thumbnails[o.id] ? getThumbnailUrl(thumbnails[o.id]) : undefined,
                                    fallbackImage: thumbnails[o.id]
                                }))
                            ]}
                            value={selectedOutfitId}
                            onChange={setSelectedOutfitId}
                            placeholder="Choose an outfit..."
                        />
                    </div>
                </div>

                {/* Footer */}
                <div className="p-6 border-t border-gray-700 bg-gray-900/50 shrink-0 flex gap-3">
                    <button
                        onClick={onClose}
                        className="flex-1 py-3 px-4 bg-gray-700 hover:bg-gray-600 text-gray-200 rounded-xl font-bold transition-all text-sm"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleConfirmGenerateByScene}
                        disabled={!selectedBundleId}
                        className="flex-1 py-3 px-4 bg-teal-600 hover:bg-teal-500 text-white rounded-xl font-bold disabled:opacity-50 disabled:cursor-not-allowed transition-all text-sm flex items-center justify-center gap-2"
                    >
                        <span>Generate</span>
                        {totalTasks > 0 && (
                            <span className="bg-black/20 px-2 py-0.5 rounded text-xs">
                                {totalTasks} Shots
                            </span>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};
