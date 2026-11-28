import React, { useState, useEffect } from 'react';
import { ShotBundle, Outfit } from '../../types';
import { CloseIcon, CameraIcon, CheckIcon, SearchIcon } from '../Shared/Icons'; // Assuming SearchIcon exists or use SVG
import { persistenceService } from '../../services/persistenceService';

interface BundleSelectionModalProps {
    isOpen: boolean;
    onClose: () => void;
    bundles: ShotBundle[];
    onConfirm: (bundleId: string, outfit: Outfit) => void;
    sceneCount: number;
}

const getThumbnailUrl = (originalUrl: string): string => {
    return originalUrl.replace(/(\.\w+)$/, '_thumb$1');
};

export const BundleSelectionModal: React.FC<BundleSelectionModalProps> = ({
    isOpen,
    onClose,
    bundles,
    onConfirm,
    sceneCount
}) => {
    const [selectedBundleId, setSelectedBundleId] = useState<string>('');
    const [selectedOutfitId, setSelectedOutfitId] = useState<string>('');
    const [outfits, setOutfits] = useState<Outfit[]>([]);
    const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
    const [searchTerm, setSearchTerm] = useState('');
    const [outfitSearchTerm, setOutfitSearchTerm] = useState('');
    const [isLoadingOutfits, setIsLoadingOutfits] = useState(false);
    const [isOutfitSelectorOpen, setIsOutfitSelectorOpen] = useState(false);

    useEffect(() => {
        if (isOpen) {
            const fetchOutfits = async () => {
                setIsLoadingOutfits(true);
                const loaded = await persistenceService.loadOutfits();
                setOutfits(loaded);
                const { bundles: bundleThumbs, outfits: outfitThumbs } = await persistenceService.getAllThumbnails();
                setThumbnails({ ...bundleThumbs, ...outfitThumbs });
                setIsLoadingOutfits(false);
            };
            fetchOutfits();
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const handleConfirm = () => {
        if (selectedBundleId) {
            const selectedOutfit = outfits.find(o => o.id === selectedOutfitId);
            if (!selectedOutfit) {
                return
            }
            onConfirm(selectedBundleId, selectedOutfit);
            onClose();
        }
    };

    const selectedBundle = bundles.find(b => b.id === selectedBundleId);
    const totalTasks = selectedBundle ? sceneCount * selectedBundle.shots.length : 0;
    const filteredBundles = bundles.filter(b => b.name.toLowerCase().includes(searchTerm.toLowerCase()));
    const filteredOutfits = outfits.filter(o =>
        o.name.toLowerCase().includes(outfitSearchTerm.toLowerCase()) ||
        (o.tags && o.tags.some(t => t.toLowerCase().includes(outfitSearchTerm.toLowerCase())))
    );

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-gray-800 rounded-3xl border border-gray-700 w-full max-w-2xl h-[90vh] flex flex-col shadow-2xl overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b border-gray-700 bg-gray-800 shrink-0">
                    <div>
                        <h2 className="text-lg font-bold text-white">Generate All Scenes</h2>
                        <p className="text-gray-400 text-xs mt-0.5">
                            Setup batch generation for <span className="text-teal-400 font-bold">{sceneCount}</span> scenes
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-xl transition-all"
                    >
                        <CloseIcon className="w-5 h-5" />
                    </button>
                </div>

                {/* Scrollable Content */}
                <div className="flex-1 overflow-y-auto p-4 space-y-5">

                    {/* 1. Search & Filter */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest">Select Shot Bundle</h3>
                        </div>
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <SearchIcon className="w-4 h-4 text-gray-500" />
                            </div>
                            <input
                                type="text"
                                placeholder="Search bundles..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full bg-gray-900 border border-gray-700 text-white text-sm rounded-xl pl-10 pr-4 py-3 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 outline-none transition-all"
                            />
                        </div>
                    </div>

                    {/* 2. Bundle List */}
                    <div className="space-y-2 max-h-[40vh] overflow-y-auto pr-1 custom-scrollbar">
                        {filteredBundles.length > 0 ? (
                            <div className="grid grid-cols-1 gap-2">
                                {filteredBundles.map(bundle => (
                                    <div
                                        key={bundle.id}
                                        onClick={() => setSelectedBundleId(bundle.id)}
                                        className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-3 group ${selectedBundleId === bundle.id
                                            ? 'border-teal-500 bg-teal-900/20'
                                            : 'border-gray-700 bg-gray-900/40 hover:bg-gray-800 hover:border-gray-600'
                                            }`}
                                    >
                                        <div className={`p-2 rounded-lg shrink-0 mt-0.5 ${selectedBundleId === bundle.id ? 'bg-teal-600 text-white' : 'bg-gray-800 text-gray-500 group-hover:text-gray-300'
                                            }`}>
                                            <CameraIcon className="w-4 h-4" />
                                        </div>
                                        <div className={`p-2 rounded-lg shrink-0 mt-0.5 ${selectedBundleId === bundle.id ? 'bg-teal-600 text-white' : 'bg-gray-800 text-gray-500 group-hover:text-gray-300'
                                            }`}>
                                            <CameraIcon className="w-4 h-4" />
                                        </div>
                                        {thumbnails[bundle.id] && (
                                            <div className="w-12 h-16 shrink-0 rounded-md overflow-hidden bg-gray-900 border border-gray-700/50">
                                                <img
                                                    src={getThumbnailUrl(thumbnails[bundle.id])}
                                                    alt={bundle.name}
                                                    className="w-full h-full object-cover object-top"
                                                    onError={(e) => { e.currentTarget.src = thumbnails[bundle.id]; }}
                                                />
                                            </div>
                                        )}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="font-bold text-gray-200 text-sm">{bundle.name}</div>
                                                <div className="text-[10px] font-bold bg-black/30 px-2 py-0.5 rounded text-gray-400 whitespace-nowrap">
                                                    {bundle.shots.length} shots
                                                </div>
                                            </div>
                                            <div className="text-xs text-gray-500 mt-0.5 line-clamp-2">{bundle.description}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-8 text-gray-500 text-sm bg-gray-900/30 rounded-xl border border-dashed border-gray-700">
                                No shot bundles found matching "{searchTerm}"
                            </div>
                        )}
                    </div>

                    {/* 3. Global Outfit Selection */}
                    <div className="space-y-2 pt-2 border-t border-gray-700/50">
                        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest">Global Outfit Override (Optional)</h3>
                        <div className="relative">
                            <button
                                onClick={() => setIsOutfitSelectorOpen(!isOutfitSelectorOpen)}
                                className="w-full bg-gray-900 border border-gray-700 text-white text-sm rounded-xl px-2 py-2 flex items-center justify-between hover:border-teal-500/50 transition-all group"
                            >
                                {selectedOutfitId ? (
                                    <div className="flex items-center gap-3">
                                        {thumbnails[selectedOutfitId] ? (
                                            <div className="w-10 h-12 rounded-lg overflow-hidden bg-gray-800 border border-gray-600">
                                                <img
                                                    src={getThumbnailUrl(thumbnails[selectedOutfitId])}
                                                    alt="Selected"
                                                    className="w-full h-full object-cover object-top"
                                                    onError={(e) => { e.currentTarget.src = thumbnails[selectedOutfitId]; }}
                                                />
                                            </div>
                                        ) : (
                                            <div className="w-10 h-10 rounded-lg bg-gray-700 flex items-center justify-center text-gray-400">
                                                <CheckIcon className="w-5 h-5" />
                                            </div>
                                        )}
                                        <div className="text-left">
                                            <div className="font-bold text-gray-200">
                                                {outfits.find(o => o.id === selectedOutfitId)?.name || 'Unknown Outfit'}
                                            </div>
                                            <div className="text-[10px] text-teal-400 font-bold">Override Active</div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-3 p-1">
                                        <div className="w-10 h-10 rounded-lg bg-gray-800 border border-gray-700 border-dashed flex items-center justify-center text-gray-500">
                                            <CloseIcon className="w-4 h-4" />
                                        </div>
                                        <div className="text-left text-gray-400">
                                            <div className="font-bold">Use Scene Defaults</div>
                                            <div className="text-[10px]">No override selected</div>
                                        </div>
                                    </div>
                                )}
                                <div className="pr-2 text-gray-400">
                                    <svg className={`w-5 h-5 transition-transform ${isOutfitSelectorOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                                </div>
                            </button>

                            {isOutfitSelectorOpen && (
                                <div className="absolute top-full left-0 right-0 mt-2 bg-gray-800 border border-gray-600 rounded-2xl shadow-2xl z-20 max-h-80 overflow-hidden flex flex-col">
                                    {/* Search Input */}
                                    <div className="p-2 border-b border-gray-700 sticky top-0 bg-gray-800 z-10">
                                        <div className="relative">
                                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                                <SearchIcon className="w-4 h-4 text-gray-500" />
                                            </div>
                                            <input
                                                type="text"
                                                placeholder="Search outfits..."
                                                value={outfitSearchTerm}
                                                onChange={(e) => setOutfitSearchTerm(e.target.value)}
                                                className="w-full bg-gray-900 border border-gray-700 text-white text-sm rounded-lg pl-10 pr-4 py-2 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 outline-none transition-all"
                                                onClick={(e) => e.stopPropagation()}
                                            />
                                        </div>
                                    </div>

                                    {/* Outfit List */}
                                    <div className="overflow-y-auto custom-scrollbar p-2 space-y-1">
                                        <div
                                            onClick={() => {
                                                setSelectedOutfitId('');
                                                setIsOutfitSelectorOpen(false);
                                                setOutfitSearchTerm('');
                                            }}
                                            className={`p-2 rounded-xl cursor-pointer flex items-center gap-3 transition-colors ${!selectedOutfitId ? 'bg-teal-900/20 border border-teal-500/30' : 'hover:bg-gray-700 border border-transparent'}`}
                                        >
                                            <div className="w-10 h-10 rounded-lg bg-gray-800 border border-gray-600 border-dashed flex items-center justify-center text-gray-500">
                                                <CloseIcon className="w-4 h-4" />
                                            </div>
                                            <div className="text-sm font-bold text-gray-300">Use Scene Defaults</div>
                                        </div>

                                        {filteredOutfits.length > 0 ? (
                                            filteredOutfits.map(o => (
                                                <div
                                                    key={o.id}
                                                    onClick={() => {
                                                        setSelectedOutfitId(o.id);
                                                        setIsOutfitSelectorOpen(false);
                                                        setOutfitSearchTerm('');
                                                    }}
                                                    className={`p-2 rounded-xl cursor-pointer flex items-center gap-3 transition-colors ${selectedOutfitId === o.id ? 'bg-teal-900/20 border border-teal-500/30' : 'hover:bg-gray-700 border border-transparent'}`}
                                                >
                                                    {thumbnails[o.id] ? (
                                                        <div className="w-10 h-12 shrink-0 rounded-lg overflow-hidden bg-gray-900 border border-gray-600">
                                                            <img
                                                                src={getThumbnailUrl(thumbnails[o.id])}
                                                                alt={o.name}
                                                                className="w-full h-full object-cover object-top"
                                                            />
                                                        </div>
                                                    ) : (
                                                        <div className="w-10 h-12 shrink-0 rounded-lg bg-gray-700 flex items-center justify-center text-gray-400">
                                                            <span className="text-xs font-bold">IMG</span>
                                                        </div>
                                                    )}
                                                    <div className="flex-1 min-w-0">
                                                        <div className="font-bold text-gray-200 text-sm truncate">{o.name}</div>
                                                        <div className="text-[10px] text-gray-500 truncate">{o.tags?.join(', ') || 'No tags'}</div>
                                                    </div>
                                                    {selectedOutfitId === o.id && <CheckIcon className="w-4 h-4 text-teal-400" />}
                                                </div>
                                            ))
                                        ) : (
                                            <div className="text-center py-4 text-gray-500 text-sm">
                                                No outfits found matching "{outfitSearchTerm}"
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="p-4 border-t border-gray-700 bg-gray-800 shrink-0 shadow-lg z-10">
                    <div className="flex gap-3">
                        <button
                            onClick={onClose}
                            className="flex-1 py-3 px-4 bg-gray-700 hover:bg-gray-600 text-gray-200 rounded-xl font-bold transition-all text-sm"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleConfirm}
                            disabled={!selectedBundleId}
                            className="flex-1 py-3 px-4 bg-teal-600 hover:bg-teal-500 text-white rounded-xl font-bold disabled:opacity-50 disabled:cursor-not-allowed transition-all text-sm flex items-center justify-center gap-2"
                        >
                            <span>Generate</span>
                            {totalTasks > 0 && <span className="bg-black/20 px-2 py-0.5 rounded text-xs">{totalTasks} Shots</span>}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};