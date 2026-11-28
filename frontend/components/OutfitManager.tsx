import React, { useState, useEffect, useRef } from 'react';
import { Outfit, Scene, Shot, ShotBundle, getXImageUrl } from '../types';
import { FormInput } from './Shared/UIComponents';
import { EditIcon, TrashIcon, CloseIcon, DownloadIcon, UploadIcon, MagicIcon, ImageIcon } from './Shared/Icons';
import { persistenceService } from '../services/persistenceService';
import { storageService } from '../services/storageService';
import { ConfirmModal } from './Modals/ConfirmModal';
import { SearchableSelect } from './Shared/SearchableSelect';

const getThumbnailUrl = (originalUrl: string): string => {
    return originalUrl.replace(/(\.\w+)$/, '_thumb$1');
};

interface OutfitManagerProps {
    scenes?: Scene[];
    shotBundles?: ShotBundle[];
    onAddToQueue?: (scene: Scene, shots: Shot[], outfit: Outfit) => void;
    addToast: (msg: string, type: 'success' | 'error') => void;
}

export const OutfitManager: React.FC<OutfitManagerProps> = ({
    scenes = [],
    shotBundles = [],
    onAddToQueue,
    addToast
}) => {
    const [outfits, setOutfits] = useState<Outfit[]>([]);
    const [editingOutfit, setEditingOutfit] = useState<Outfit | null>(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [deleteCandidate, setDeleteCandidate] = useState<Outfit | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const outfitImageUploadRef = useRef<HTMLInputElement>(null);
    const [uploadTargetOutfitId, setUploadTargetOutfitId] = useState<string | null>(null);
    const [importProgress, setImportProgress] = useState<{ current: number; total: number } | null>(null);
    const [thumbnails, setThumbnails] = useState<Record<string, string>>({});

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 9;

    // Batch Generation State
    const [showBatchModal, setShowBatchModal] = useState(false);
    const [selectedBatchSceneId, setSelectedBatchSceneId] = useState('');
    const [selectedBatchBundleId, setSelectedBatchBundleId] = useState('');
    const [targetOutfit, setTargetOutfit] = useState<Outfit | null>(null);

    // Thumbnail Preview State
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
    const [outfitMenuOpen, setOutfitMenuOpen] = useState<string | null>(null);

    useEffect(() => {
        loadOutfits().then(() => console.log('load outfits ok'));
    }, []);

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm]);

    const loadOutfits = async () => {
        try {
            const loaded = await persistenceService.loadOutfits();
            setOutfits(loaded);

            // Load thumbnails separately
            const { outfits: thumbs, bundles: bundleThumbs, scenes: sceneThumbs } = await persistenceService.getAllThumbnails();
            setThumbnails({ ...thumbs, ...bundleThumbs, ...sceneThumbs });
        } catch (error) {
            console.error("Failed to load outfits", error);
            addToast("Failed to load outfits", 'error');
        }
    };

    const filtered = [...outfits]
        .sort((a, b) => a.name.localeCompare(b.name))
        .filter(o =>
            o.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (o.tags || []).some(t => t.toLowerCase().includes(searchTerm.toLowerCase()))
        );

    const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
    const paginatedOutfits = filtered.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingOutfit) return;

        const outfitToSave = editingOutfit.id
            ? editingOutfit
            : { ...editingOutfit, id: `outfit_${Date.now()}_${Math.random().toString(36).substring(2, 9)}` };

        const updated = editingOutfit.id
            ? outfits.map(o => o.id === outfitToSave.id ? outfitToSave : o)
            : [...outfits, outfitToSave];

        setOutfits(updated);
        await persistenceService.saveOutfit(outfitToSave);
        setEditingOutfit(null);
        addToast('Outfit saved successfully', 'success');

        // Refresh thumbnails if image changed (optimistic update)
        if (outfitToSave.image?.url) {
            setThumbnails(prev => ({ ...prev, [outfitToSave.id]: getThumbnailUrl(outfitToSave.image!.url) }));
        }
    };

    const handleDelete = async () => {
        if (!deleteCandidate) return;
        setOutfits(outfits.filter(o => o.id !== deleteCandidate.id));
        await persistenceService.deleteOutfit(deleteCandidate.id);
        setDeleteCandidate(null);
        addToast(`Deleted outfit "${deleteCandidate.name}"`, 'success');
    };

    const handleToggleImageDisabled = async (outfitId: string) => {
        const outfit = outfits.find(o => o.id === outfitId);
        if (!outfit || !outfit.image) return;
        const updatedOutfit = { ...outfit, image: { ...outfit.image, isDisabled: !outfit.image.isDisabled } };
        const updated = outfits.map(o => o.id === outfitId ? updatedOutfit : o);
        setOutfits(updated);
        await persistenceService.saveOutfit(updatedOutfit);
        addToast(updatedOutfit.image.isDisabled ? 'Image disabled' : 'Image enabled', 'success');
    };

    const handleClearImageUrl = async (outfitId: string) => {
        const outfit = outfits.find(o => o.id === outfitId);
        if (!outfit) return;
        const { image, ...rest } = outfit;
        const updatedOutfit = { ...rest } as Outfit;
        const updated = outfits.map(o => o.id === outfitId ? updatedOutfit : o);
        setOutfits(updated);
        await persistenceService.saveOutfit(updatedOutfit);
        addToast('Image cleared', 'success');
    };

    const handleTriggerOutfitUpload = (id: string) => {
        setUploadTargetOutfitId(id);
        setTimeout(() => outfitImageUploadRef.current?.click(), 0);
    };

    const handleUploadOutfitImage = (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0];
        if (!f || !uploadTargetOutfitId) return;
        const r = new FileReader();
        r.onloadend = async () => {
            const b64 = r.result as string;
            const res = await storageService.uploadImage(b64, `outfits/${uploadTargetOutfitId}_${Date.now()}`);
            const url = res.url;

            // Update in the list if it exists
            const outfit = outfits.find(o => o.id === uploadTargetOutfitId);
            if (outfit) {
                const updatedOutfit = { ...outfit, image: { url, isDisabled: false } };
                await persistenceService.saveOutfit(updatedOutfit);
                setOutfits(prev => prev.map(o => o.id === uploadTargetOutfitId ? updatedOutfit : o));
                setThumbnails(prev => ({ ...prev, [uploadTargetOutfitId]: getThumbnailUrl(url) }));
            }

            // Update in the editor if it's currently open
            if (editingOutfit && (editingOutfit.id === uploadTargetOutfitId || uploadTargetOutfitId === 'temp')) {
                setEditingOutfit(prev => prev ? {
                    ...prev,
                    image: { url, isDisabled: false }
                } : null);
            }

            addToast('Outfit image updated', 'success');
        };
        r.readAsDataURL(f);
        e.target.value = '';
    };

    const handleExport = () => {
        const dataStr = JSON.stringify(outfits, null, 2);
        const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
        const linkElement = document.createElement('a');
        linkElement.setAttribute('href', dataUri);
        linkElement.setAttribute('download', 'outfits.json');
        linkElement.click();
    };

    const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const imported = JSON.parse(event.target?.result as string);
                if (Array.isArray(imported)) {
                    const merged = [...outfits];
                    setImportProgress({ current: 0, total: imported.length });

                    for (let i = 0; i < imported.length; i++) {
                        const outfit = imported[i];
                        if (!outfit.id) outfit.id = `outfit_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
                        const idx = merged.findIndex(o => o.id === outfit.id);
                        if (idx >= 0) merged[idx] = outfit;
                        else merged.push(outfit);
                    }

                    for (let i = 0; i < merged.length; i++) {
                        await persistenceService.saveOutfit(merged[i]);
                        setImportProgress({ current: i + 1, total: merged.length });
                    }

                    setOutfits(merged);
                    setImportProgress(null);
                    addToast(`Imported ${imported.length} outfits`, 'success');
                }
            } catch (err) {
                setImportProgress(null);
                addToast("Import failed: Invalid JSON", 'error');
            }
        };
        reader.readAsText(file);
        e.target.value = "";
    };

    const handleBatchGenerate = async () => {
        if (!selectedBatchSceneId || !selectedBatchBundleId || !onAddToQueue) return;

        const scene = scenes.find(s => s.id === selectedBatchSceneId);
        const bundle = shotBundles.find(b => b.id === selectedBatchBundleId);

        if (!scene || !bundle) return;

        let count = 0;
        const outfitsToProcess = targetOutfit ? [targetOutfit] : filtered;

        for (const outfit of outfitsToProcess) { // Use 'filtered' so user can filter by tag then generate
            // Pass image if available, otherwise pass text override/description
            onAddToQueue(scene, bundle.shots, outfit);
            count++;
        }

        addToast(`Added ${count} tasks to queue (Scene: ${scene.name}, Bundle: ${bundle.name})`, 'success');
        setShowBatchModal(false);
        setTargetOutfit(null);
    };

    const renderPagination = () => {
        if (totalPages <= 1) return null;
        return (
            <div className="flex justify-center items-center gap-2 my-6">
                <button onClick={() => setCurrentPage(1)} disabled={currentPage === 1} className="px-3 py-1.5 bg-gray-800 rounded-lg disabled:opacity-50 text-xs font-bold uppercase hover:bg-gray-700 transition-colors">First</button>
                <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="px-3 py-1.5 bg-gray-800 rounded-lg disabled:opacity-50 text-xs font-bold uppercase hover:bg-gray-700 transition-colors">Prev</button>
                <span className="text-gray-400 text-xs px-2">Page <span className="text-white font-bold">{currentPage}</span> / <span className="text-white font-bold">{totalPages}</span></span>
                <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="px-3 py-1.5 bg-gray-800 rounded-lg disabled:opacity-50 text-xs font-bold uppercase hover:bg-gray-700 transition-colors">Next</button>
                <button onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages} className="px-3 py-1.5 bg-gray-800 rounded-lg disabled:opacity-50 text-xs font-bold uppercase hover:bg-gray-700 transition-colors">Last</button>
            </div>
        );
    };

    return (
        <div className="animate-in fade-in duration-500 pb-20">
            <header className="mb-10 flex flex-col lg:flex-row justify-between items-start lg:items-end gap-4 lg:gap-0">
                <div>
                    <h2 className="text-2xl lg:text-3xl font-bold mb-2">Outfit Manager</h2>
                    <p className="text-gray-400 text-sm">Centralized wardrobe for your characters.</p>
                </div>
                <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center w-full lg:w-auto">
                    <div className="relative w-full md:w-64">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                        </div>
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Search outfits..."
                            className="bg-gray-900 border border-gray-700 text-gray-300 text-sm rounded-xl focus:ring-teal-500 focus:border-teal-500 block w-full pl-10 p-2.5"
                        />
                    </div>

                    <div className="flex gap-2 overflow-x-auto pb-1 md:pb-0 no-scrollbar">
                        {onAddToQueue && (
                            <button
                                onClick={() => {
                                    setTargetOutfit(null);
                                    setShowBatchModal(true);
                                }}
                                className="p-3 bg-purple-600 hover:bg-purple-500 rounded-xl transition-all flex items-center justify-center font-bold text-white shadow-lg shadow-purple-500/20 shrink-0"
                                title="Generate Filtered Outfits"
                            >
                                <MagicIcon className="w-5 h-5" />
                            </button>
                        )}

                        <input type="file" accept=".json" ref={fileInputRef} onChange={handleImport} className="hidden" />
                        <input type="file" accept="image/*" ref={outfitImageUploadRef} onChange={handleUploadOutfitImage} className="hidden" />
                        <button onClick={() => fileInputRef.current?.click()} className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-3 rounded-xl font-bold border border-gray-700 transition-all flex items-center gap-2 shrink-0" title="Import JSON"><UploadIcon className="w-5 h-5" /></button>
                        <button onClick={handleExport} className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-3 rounded-xl font-bold border border-gray-700 transition-all flex items-center gap-2 shrink-0" title="Export JSON"><DownloadIcon className="w-5 h-5" /></button>
                        <button
                            onClick={() => setEditingOutfit({ id: '', name: '', description: '', tags: [] })}
                            className="bg-teal-600 hover:bg-teal-500 text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-teal-500/20 transition-all whitespace-nowrap shrink-0"
                        >
                            + New
                        </button>
                    </div>
                </div>
            </header>

            {renderPagination()}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                {paginatedOutfits.length > 0 ? paginatedOutfits.map(outfit => (
                    <div key={outfit.id} className="bg-gray-800 rounded-3xl p-6 border border-gray-700 hover:border-teal-500/50 transition-all group flex flex-col h-full">
                        <div className="flex gap-4 mb-4">
                            <div className="flex-1 min-w-0">
                                <div className="flex justify-between items-start mb-2">
                                    <h3 className="text-xl font-bold text-white group-hover:text-teal-400 transition-colors break-words pr-2">{outfit.name}</h3>
                                    <div className="flex gap-1 shrink-0">
                                        <button
                                            onClick={() => {
                                                setTargetOutfit(outfit);
                                                setShowBatchModal(true);
                                            }}
                                            className="p-2 bg-gray-900 rounded-lg text-purple-400 hover:bg-purple-600 hover:text-white transition-all"
                                            title="Generate with this outfit"
                                        >
                                            <MagicIcon className="w-4 h-4" />
                                        </button>
                                        <div className="relative">
                                            <button
                                                title={outfit.image ? "Manage image" : "Upload image"}
                                                onClick={() => outfit.image ? setOutfitMenuOpen(outfitMenuOpen === outfit.id ? null : outfit.id) : handleTriggerOutfitUpload(outfit.id)}
                                                className={`p-2 rounded-lg transition-all border ${outfit.image
                                                    ? (outfit.image.isDisabled ? 'bg-gray-900 text-gray-400 border-gray-700' : 'bg-blue-900/30 text-blue-400 border-blue-500/30')
                                                    : 'bg-gray-900 hover:bg-blue-600/20 text-blue-400 border-gray-700'}`}
                                            >
                                                <ImageIcon className="w-4 h-4" />
                                            </button>

                                            {outfitMenuOpen === outfit.id && outfit.image && (
                                                <>
                                                    <div className="fixed inset-0 z-40" onClick={() => setOutfitMenuOpen(null)} />
                                                    <div className="absolute top-full right-0 mt-2 w-32 bg-gray-800 border border-gray-700 rounded-xl shadow-2xl overflow-hidden z-50 animate-in slide-in-from-top-2">
                                                        <button
                                                            onClick={() => { handleToggleImageDisabled(outfit.id); setOutfitMenuOpen(null); }}
                                                            className="w-full text-left px-4 py-2 hover:bg-gray-700 text-[10px] font-bold uppercase transition-colors flex items-center gap-2"
                                                        >
                                                            <div className={`w-2 h-2 rounded-full ${outfit.image.isDisabled ? 'bg-green-500' : 'bg-yellow-500'}`} />
                                                            {outfit.image.isDisabled ? 'Enable' : 'Disable'}
                                                        </button>
                                                        <button
                                                            onClick={() => { handleClearImageUrl(outfit.id); setOutfitMenuOpen(null); }}
                                                            className="w-full text-left px-4 py-2 hover:bg-red-950 text-red-400 text-[10px] font-bold uppercase transition-colors border-t border-gray-700 flex items-center gap-2"
                                                        >
                                                            <TrashIcon className="w-3 h-3" />
                                                            Delete Image
                                                        </button>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                        <button onClick={() => setEditingOutfit({ ...outfit, tags: outfit.tags || [] })} className="p-2 bg-gray-900 rounded-lg text-teal-400 hover:bg-teal-600 hover:text-white transition-all"><EditIcon className="w-4 h-4" /></button>
                                        <button onClick={() => setDeleteCandidate(outfit)} className="p-2 bg-gray-900 rounded-lg text-gray-500 hover:bg-red-600 hover:text-white transition-all"><TrashIcon className="w-4 h-4" /></button>
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-sm text-gray-400 line-clamp-3" title={outfit.description}>{outfit.description}</p>
                                    {outfit.outfit_override && (
                                        <p className="text-xs text-teal-500/80 italic line-clamp-2" title={outfit.outfit_override}>Override: {outfit.outfit_override}</p>
                                    )}
                                </div>
                            </div>

                            {/* Thumbnail */}
                            {(outfit.image?.url || outfit.thumbnailUrl || thumbnails[outfit.id]) && (
                                <div
                                    className={`w-20 h-28 shrink-0 rounded-xl overflow-hidden bg-gray-900 border transition-colors relative cursor-help ${outfit.image?.isDisabled ? 'border-gray-700 opacity-40 grayscale' : 'border-gray-700/50 group-hover:border-teal-500/30'}`}
                                    onMouseEnter={(e) => {
                                        const url = getXImageUrl(outfit.image) || '';
                                        setPreviewImage(thumbnails[outfit.id] || getThumbnailUrl(url) || url || null);
                                        setMousePos({ x: e.clientX, y: e.clientY });
                                    }}
                                    onMouseMove={(e) => {
                                        setMousePos({ x: e.clientX, y: e.clientY });
                                    }}
                                    onMouseLeave={() => setPreviewImage(null)}
                                >
                                    <img
                                        src={thumbnails[outfit.id] || getThumbnailUrl(outfit.image?.url || '') || outfit.image?.url}
                                        alt={outfit.name}
                                        className="w-full h-full object-cover object-top"
                                        onError={(e) => {
                                            if (outfit.image?.url && e.currentTarget.src !== outfit.image.url) {
                                                e.currentTarget.src = outfit.image.url;
                                            }
                                        }}
                                    />
                                    {outfit.image?.isDisabled && (
                                        <div className="absolute inset-0 bg-gray-900/40 flex items-center justify-center">
                                            <div className="bg-gray-800/90 backdrop-blur-sm p-1.5 rounded-lg border border-white/10">
                                                <EditIcon className="w-3 h-3 text-gray-400" />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="mt-auto">
                            {outfit.tags && outfit.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                    {outfit.tags.map((t, i) => <span key={i} className="text-[9px] bg-teal-900/50 text-teal-300 px-1.5 py-0.5 rounded border border-teal-500/20">{t}</span>)}
                                </div>
                            )}
                        </div>
                    </div>
                )) : (
                    <div className="col-span-full text-center py-20 text-gray-500 border border-dashed border-gray-700 rounded-3xl">
                        No outfits found matching "{searchTerm}"
                    </div>
                )}
            </div>

            {renderPagination()}

            {/* Edit Modal */}
            {editingOutfit && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-gray-800 border border-gray-700 w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
                        <div className="p-8 pb-4 flex justify-between items-center border-b border-gray-700/50">
                            <h3 className="text-2xl font-bold text-white">{editingOutfit.id ? 'Edit Outfit' : 'New Outfit'}</h3>
                            <button onClick={() => setEditingOutfit(null)} className="p-2 hover:bg-gray-700 rounded-full transition-colors"><CloseIcon className="w-6 h-6 text-gray-400" /></button>
                        </div>

                        <div className="p-8 overflow-y-auto custom-scrollbar space-y-6">
                            <form id="outfit-form" onSubmit={handleSave} className="space-y-6">
                                <FormInput
                                    label="Outfit Name"
                                    vi="Tên trang phục"
                                    value={editingOutfit.name}
                                    onChange={(e: any) => setEditingOutfit({ ...editingOutfit, name: e.target.value })}
                                    required
                                />

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="text-[10px] text-gray-400 font-bold uppercase mb-1 block">Reference Image URL</label>
                                        <div className="flex gap-2 mb-2">
                                            <input
                                                type="text"
                                                value={editingOutfit.image?.url || ''}
                                                onChange={(e) => setEditingOutfit({
                                                    ...editingOutfit,
                                                    image: {
                                                        url: e.target.value,
                                                        isDisabled: editingOutfit.image?.isDisabled ?? false
                                                    }
                                                })}
                                                className="flex-1 bg-gray-900 border-none rounded-lg text-sm p-3 text-white focus:ring-1 focus:ring-teal-500"
                                                placeholder="https://..."
                                            />
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setUploadTargetOutfitId(editingOutfit.id || 'temp');
                                                    setTimeout(() => outfitImageUploadRef.current?.click(), 0);
                                                }}
                                                className="p-3 bg-gray-900 hover:bg-gray-700 text-teal-400 rounded-lg transition-all border border-gray-700"
                                                title="Upload Image"
                                            >
                                                <UploadIcon className="w-4 h-4" />
                                            </button>
                                            {editingOutfit.image?.url && (
                                                <button
                                                    type="button"
                                                    onClick={() => setEditingOutfit({
                                                        ...editingOutfit,
                                                        image: { ...editingOutfit.image!, isDisabled: !editingOutfit.image!.isDisabled }
                                                    })}
                                                    className={`px-3 rounded-lg text-[10px] font-bold uppercase border transition-all ${editingOutfit.image.isDisabled ? 'bg-yellow-600/20 border-yellow-500/50 text-yellow-500' : 'bg-green-600/20 border-green-500/50 text-green-500'}`}
                                                >
                                                    {editingOutfit.image.isDisabled ? 'Disabled' : 'Enabled'}
                                                </button>
                                            )}
                                        </div>
                                        {editingOutfit.image?.url && (
                                            <div className="mt-2 h-40 w-full rounded-xl overflow-hidden bg-gray-900 border border-gray-700 relative">
                                                <img src={editingOutfit.image.url} alt="Preview" className={`w-full h-full object-contain ${editingOutfit.image.isDisabled ? 'opacity-40 grayscale' : ''}`} onError={(e) => e.currentTarget.style.display = 'none'} />
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const { image, ...rest } = editingOutfit;
                                                        setEditingOutfit({ ...rest } as Outfit);
                                                    }}
                                                    className="absolute top-2 right-2 p-1.5 bg-red-600/80 hover:bg-red-600 text-white rounded-lg transition-colors"
                                                    title="Remove Image"
                                                >
                                                    <TrashIcon className="w-3 h-3" />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                    <div className="space-y-4">
                                        <div>
                                            <label className="text-[10px] text-gray-400 font-bold uppercase mb-1 block">Description</label>
                                            <textarea
                                                value={editingOutfit.description}
                                                onChange={(e) => setEditingOutfit({ ...editingOutfit, description: e.target.value })}
                                                className="w-full bg-gray-900 border-none rounded-lg text-sm p-3 text-white h-24 focus:ring-1 focus:ring-teal-500"
                                                placeholder="Describe the outfit..."
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] text-gray-400 font-bold uppercase mb-1 block">Text Override (Gemini Prompt)</label>
                                            <textarea
                                                value={editingOutfit.outfit_override || ''}
                                                onChange={(e) => setEditingOutfit({ ...editingOutfit, outfit_override: e.target.value })}
                                                className="w-full bg-gray-900 border-none rounded-lg text-sm p-3 text-white h-24 focus:ring-1 focus:ring-teal-500"
                                                placeholder="Force specific prompt text for this outfit..."
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <label className="text-[10px] text-gray-400 font-bold uppercase mb-1 block">Tags</label>
                                    <input
                                        type="text"
                                        value={editingOutfit.tags.join(', ')}
                                        onChange={(e) => setEditingOutfit({ ...editingOutfit, tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean) })}
                                        className="w-full bg-gray-900 border-none rounded-lg text-sm p-3 text-white focus:ring-1 focus:ring-teal-500"
                                        placeholder="casual, winter, dress, red..."
                                    />
                                    <div className="flex flex-wrap gap-2 mt-2">
                                        {['Casual', 'Formal', 'Winter', 'Summer', 'Fantasy', 'Sci-Fi'].map(tag => (
                                            <button
                                                key={tag}
                                                type="button"
                                                onClick={() => {
                                                    if (!editingOutfit.tags.includes(tag)) {
                                                        setEditingOutfit({ ...editingOutfit, tags: [...editingOutfit.tags, tag] });
                                                    }
                                                }}
                                                className="text-xs bg-gray-700 hover:bg-teal-600 hover:text-white px-2 py-1 rounded-lg transition-colors border border-gray-600"
                                            >
                                                + {tag}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </form>
                        </div>

                        <div className="p-6 border-t border-gray-700/50 flex justify-end gap-3 bg-gray-900/30">
                            <button onClick={() => setEditingOutfit(null)} className="px-6 py-3 rounded-xl font-bold text-gray-400 hover:text-white hover:bg-gray-800 transition-all">Cancel</button>
                            <button type="submit" form="outfit-form" className="px-8 py-3 bg-teal-600 hover:bg-teal-500 text-white rounded-xl font-bold shadow-lg shadow-teal-500/20 transition-all">Save Outfit</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Batch Generation Modal */}
            {showBatchModal && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-gray-800 border border-gray-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-6">
                            <h3 className="text-xl font-bold text-white mb-2">Batch Generate</h3>
                            <p className="text-gray-400 text-sm mb-6">
                                Generate images for {targetOutfit ? (
                                    <span className="text-purple-400 font-bold">"{targetOutfit.name}"</span>
                                ) : (
                                    <span className="text-teal-400 font-bold">{filtered.length} filtered outfits</span>
                                )}.
                            </p>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Select Scene</label>
                                    <SearchableSelect
                                        options={[...scenes].sort((a, b) => a.name.localeCompare(b.name)).map(s => ({
                                            label: s.name,
                                            value: s.id,
                                            thumbnail: thumbnails[s.id] ? getThumbnailUrl(thumbnails[s.id]) : undefined,
                                            fallbackImage: thumbnails[s.id]
                                        }))}
                                        value={selectedBatchSceneId}
                                        onChange={setSelectedBatchSceneId}
                                        placeholder="Choose a scene..."
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Select Shot Bundle</label>
                                    <SearchableSelect
                                        options={[...shotBundles].sort((a, b) => a.name.localeCompare(b.name)).map(b => ({
                                            label: b.name,
                                            value: b.id,
                                            subLabel: `${b.shots?.length || 0} shots`,
                                            thumbnail: thumbnails[b.id] ? getThumbnailUrl(thumbnails[b.id]) : undefined,
                                            fallbackImage: thumbnails[b.id]
                                        }))}
                                        value={selectedBatchBundleId}
                                        onChange={setSelectedBatchBundleId}
                                        placeholder="Choose a bundle..."
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="bg-gray-900/50 p-4 flex gap-3 justify-end border-t border-gray-700">
                            <button
                                onClick={() => setShowBatchModal(false)}
                                className="px-4 py-2 rounded-lg text-sm font-bold text-gray-400 hover:bg-gray-800 transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleBatchGenerate}
                                disabled={!selectedBatchSceneId || !selectedBatchBundleId}
                                className="px-4 py-2 rounded-lg text-sm font-bold text-white bg-purple-600 hover:bg-purple-500 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                            >
                                {targetOutfit ? 'Generate' : 'Generate All'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {importProgress && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
                    <div className="bg-gray-800 rounded-2xl p-6 border border-gray-700 w-80">
                        <h3 className="text-lg font-bold mb-4">Importing Outfits...</h3>
                        <div className="w-full bg-gray-700 rounded-full h-2 mb-2">
                            <div className="bg-teal-500 h-2 rounded-full transition-all" style={{ width: `${(importProgress.current / importProgress.total) * 100}%` }}></div>
                        </div>
                        <p className="text-sm text-gray-400 text-center">{importProgress.current} / {importProgress.total}</p>
                    </div>
                </div>
            )}

            {deleteCandidate && (
                <ConfirmModal
                    title="Delete Outfit"
                    message={`Permanently delete "${deleteCandidate.name}"?`}
                    isDanger
                    confirmText="Delete"
                    onConfirm={handleDelete}
                    onCancel={() => setDeleteCandidate(null)}
                />
            )}

            {/* Thumbnail Preview Overlay */}
            {/* Thumbnail Preview Tooltip */}
            {previewImage && (
                <div
                    className="fixed z-[100] pointer-events-none p-2 bg-gray-900 border border-gray-600 rounded-xl shadow-2xl animate-in fade-in duration-75"
                    style={{
                        top: mousePos.y + 16,
                        left: mousePos.x + 16,
                        maxWidth: '240px'
                    }}
                >
                    <img
                        src={previewImage.replace('_thumb', '')}
                        alt="Preview"
                        className="w-full h-auto rounded-lg"
                    />
                </div>
            )}

        </div>
    );
};
