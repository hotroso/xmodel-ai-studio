import React, { useState } from 'react';
import {ShotBundle, Shot, Outfit, Scene} from '../types';
import { Section, InputGroup, FormInput } from './Shared/UIComponents';
import { EditIcon, TrashIcon, CopyIcon, CameraIcon, DownloadIcon, UploadIcon, MagicIcon } from './Shared/Icons';
import { ConfirmModal } from './Modals/ConfirmModal';
import { SearchableSelect } from './Shared/SearchableSelect';

const getThumbnailUrl = (originalUrl: string): string => {
    return originalUrl.replace(/(\.\w+)$/, '_thumb$1');
};

interface ShotBundleManagerProps {
    bundles: ShotBundle[];
    setBundles: (bundles: ShotBundle[]) => void;
    addToast: (message: string, type: 'success' | 'error' | 'info') => void;
    scenes?: import('../types').Scene[];
    outfits?: import('../types').Outfit[];
    onAddToQueue?: (scene: Scene, shots: Shot[], outfit: Outfit) => void;
}

const INITIAL_SHOT: Shot = {
    shot_id: '',
    role: 'action',
    shot_type: 'mid shot',
    camera_angle: 'eye-level',
    composition: 'rule of thirds',
    focus: 'subject'
};

export const ShotBundleManager: React.FC<ShotBundleManagerProps> = ({ bundles, setBundles, addToast, scenes, onAddToQueue }) => {
    const [editingBundle, setEditingBundle] = useState<ShotBundle | null>(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 9;
    const fileInputRef = React.useRef<HTMLInputElement>(null);
    const [bundleToDelete, setBundleToDelete] = useState<ShotBundle | null>(null);
    const [importProgress, setImportProgress] = useState<{ current: number; total: number } | null>(null);
    const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

    // Batch Generation State
    const [showBatchModal, setShowBatchModal] = useState(false);
    const [selectedBatchSceneId, setSelectedBatchSceneId] = useState('');
    const [selectedBatchOutfitId, setSelectedBatchOutfitId] = useState('');
    const [targetBundle, setTargetBundle] = useState<ShotBundle | null>(null);
    const [outfits, setOutfits] = useState<Outfit[]>([]);

    const [filterShotCount, setFilterShotCount] = useState<number | 'all'>('all');

    // Get unique shot counts for filter dropdown
    const uniqueShotCounts = Array.from(new Set(bundles.map(b => b.shots.length))).sort((a, b) => a - b);

    // Filter and Pagination Logic
    const filteredBundles = bundles
        .sort((a, b) => (a.name || "").localeCompare(b.name || ""))
        .filter(b => {
            const matchesSearch = (b.name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
                (b.description || "").toLowerCase().includes(searchTerm.toLowerCase());
            const matchesCount = filterShotCount === 'all' || b.shots.length === filterShotCount;
            return matchesSearch && matchesCount;
        });

    const totalPages = Math.ceil(filteredBundles.length / ITEMS_PER_PAGE);
    const paginatedBundles = filteredBundles.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

    React.useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm]);

    React.useEffect(() => {
        const loadThumbnails = async () => {
            const { persistenceService } = await import('../services/persistenceService');
            const { bundles: thumbs } = await persistenceService.getAllThumbnails();
            setThumbnails(thumbs);
        };
        if (bundles.length > 0) loadThumbnails();
    }, [bundles]);

    const handleSaveBundle = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingBundle) return;

        const bundleToSave = editingBundle.id
            ? editingBundle
            : { ...editingBundle, id: `bundle_${Date.now()}` };

        const updatedBundles = editingBundle.id
            ? bundles.map(b => b.id === bundleToSave.id ? bundleToSave : b)
            : [...bundles, bundleToSave];

        setBundles(updatedBundles);

        // Save to backend
        const { persistenceService } = await import('../services/persistenceService');
        await persistenceService.saveShotBundle(bundleToSave);

        setEditingBundle(null);
        addToast('Bundle saved successfully', 'success');
    };

    const handleAddShot = () => {
        if (!editingBundle) return;
        setEditingBundle({
            ...editingBundle,
            shots: [...editingBundle.shots, { ...INITIAL_SHOT, shot_id: `shot_${Date.now()}` }]
        });
    };

    const handleRemoveShot = (index: number) => {
        if (!editingBundle) return;
        const newShots = [...editingBundle.shots];
        newShots.splice(index, 1);
        setEditingBundle({ ...editingBundle, shots: newShots });
    };

    const updateShot = (index: number, field: keyof Shot, value: string) => {
        if (!editingBundle) return;
        const newShots = [...editingBundle.shots];
        newShots[index] = { ...newShots[index], [field]: value };
        setEditingBundle({ ...editingBundle, shots: newShots });
    };

    const handleExportBundles = () => {
        const dataStr = JSON.stringify(bundles, null, 2);
        const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
        const exportFileDefaultName = 'shot_bundles.json';

        const linkElement = document.createElement('a');
        linkElement.setAttribute('href', dataUri);
        linkElement.setAttribute('download', exportFileDefaultName);
        linkElement.click();
    };

    React.useEffect(() => {
        if (showBatchModal) {
            const loadData = async () => {
                const { persistenceService } = await import('../services/persistenceService');
                const loadedOutfits = await persistenceService.loadOutfits();
                setOutfits(loadedOutfits);
            };
            loadData();
        }
    }, [showBatchModal]);

    const handleBatchGenerate = async () => {
        if (!selectedBatchSceneId || !onAddToQueue || (!scenes && !selectedBatchSceneId)) return;

        const scene = scenes?.find(s => s.id === selectedBatchSceneId);
        if (!scene) {
            return;
        }

        // Determine bundles to process
        const bundlesToProcess = targetBundle ? [targetBundle] : filteredBundles;
        let count = 0;

        // Get selected outfit details
        const outfit = outfits.find(o => o.id === selectedBatchOutfitId);
        if (!outfit) {
            return;
        }

        for (const bundle of bundlesToProcess) {
            // Create scene snapshot with this bundle's shots
            onAddToQueue(scene, bundle.shots, outfit);
            count += bundle.shots.length; // Counting shots or tasks? usually tasks (1 per scene/bundle combo? No, addToQueue adds 1 task which generates N shots)
            // Actually onAddToQueue adds 1 task to queue, which contains the scene with N shots.
            // So we are adding 1 task per bundle.
            // But let's count tasks.
        }

        addToast(`Added ${bundlesToProcess.length} tasks to queue (${count} shots total)`, 'success');
        setShowBatchModal(false);
        setTargetBundle(null);
    };

    const handleImportBundles = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const importedBundles = JSON.parse(event.target?.result as string);
                if (Array.isArray(importedBundles)) {
                    const { persistenceService } = await import('../services/persistenceService');
                    const merged = [...bundles];

                    setImportProgress({ current: 0, total: importedBundles.length });

                    for (const bundle of importedBundles) {
                        if (!bundle.id) {
                            bundle.id = `bundle_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
                        }

                        const idx = merged.findIndex(o => o.id === bundle.id);
                        if (idx >= 0) {
                            merged[idx] = bundle;
                        } else {
                            merged.push(bundle);
                        }
                    }

                    await persistenceService.saveShotBundles(merged);
                    setImportProgress(null);
                    setBundles(merged);
                    addToast(`Imported ${importedBundles.length} bundles successfully.`, 'success');
                } else {
                    addToast("Invalid JSON: Root must be an array.", 'error');
                }
            } catch (err) {
                setImportProgress(null);
                addToast("Failed to parse JSON.", 'error');
            }
        };
        reader.readAsText(file);
        e.target.value = "";
    };

    const renderPagination = () => {
        if (totalPages <= 1) return null;
        return (
            <div className="flex justify-center items-center gap-2 my-6">
                <button
                    onClick={() => setCurrentPage(1)}
                    disabled={currentPage === 1}
                    className="px-3 py-1.5 bg-gray-800 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-700 transition-colors text-xs font-bold uppercase"
                >
                    First
                </button>
                <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="px-3 py-1.5 bg-gray-800 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-700 transition-colors text-xs font-bold uppercase"
                >
                    Pre
                </button>
                <span className="text-gray-400 text-xs px-2">
                    Page <span className="text-white font-bold">{currentPage}</span> / <span className="text-white font-bold">{totalPages}</span>
                </span>
                <button
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="px-3 py-1.5 bg-gray-800 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-700 transition-colors text-xs font-bold uppercase"
                >
                    Next
                </button>
                <button
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={currentPage === totalPages}
                    className="px-3 py-1.5 bg-gray-800 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-700 transition-colors text-xs font-bold uppercase"
                >
                    Last
                </button>
            </div>
        );
    };

    return (
        <div className="animate-in fade-in duration-500 pb-20">
            <header className="mb-10 flex flex-col lg:flex-row justify-between items-start lg:items-end gap-4 lg:gap-0">
                <div>
                    <h2 className="text-2xl lg:text-3xl font-bold mb-2">Cinematic Shot Bundles</h2>
                    <p className="text-gray-400 text-sm">Create reusable shot lists for your scenes.</p>
                </div>
                {!editingBundle && (
                    <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center w-full lg:w-auto">
                        <div className="relative w-full md:w-64">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                            </div>
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="Search bundles..."
                                className="bg-gray-900 border border-gray-700 text-gray-300 text-sm rounded-xl focus:ring-teal-500 focus:border-teal-500 block w-full pl-10 p-2.5"
                            />
                        </div>

                        <select
                            value={filterShotCount}
                            onChange={(e) => setFilterShotCount(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                            className="bg-gray-900 border border-gray-700 text-gray-300 text-sm rounded-xl focus:ring-teal-500 focus:border-teal-500 p-2.5"
                        >
                            <option value="all">All Lengths</option>
                            {uniqueShotCounts.map(count => (
                                <option key={count} value={count}>{count} shots</option>
                            ))}
                        </select>

                        <div className="flex gap-2 overflow-x-auto pb-1 md:pb-0 no-scrollbar">
                            {onAddToQueue && (
                                <button
                                    onClick={() => {
                                        setTargetBundle(null);
                                        setShowBatchModal(true);
                                    }}
                                    className="p-3 bg-purple-600 hover:bg-purple-500 rounded-xl transition-all flex items-center justify-center font-bold text-white shadow-lg shadow-purple-500/20 shrink-0"
                                    title="Generate Filtered Bundles"
                                >
                                    <MagicIcon className="w-5 h-5" />
                                </button>
                            )}

                            <input
                                type="file"
                                accept=".json"
                                ref={fileInputRef}
                                onChange={handleImportBundles}
                                className="hidden"
                            />
                            <button
                                onClick={() => fileInputRef.current?.click()}
                                className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-3 rounded-xl font-bold border border-gray-700 transition-all flex items-center gap-2 shrink-0"
                                title="Import JSON"
                            >
                                <UploadIcon className="w-5 h-5" />
                            </button>
                            <button
                                onClick={handleExportBundles}
                                className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-3 rounded-xl font-bold border border-gray-700 transition-all flex items-center gap-2 shrink-0"
                                title="Export JSON"
                            >
                                <DownloadIcon className="w-5 h-5" />
                            </button>
                            <button
                                onClick={() => setEditingBundle({ id: '', name: '', description: '', shots: [INITIAL_SHOT] })}
                                className="bg-teal-600 hover:bg-teal-500 text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-teal-500/20 transition-all whitespace-nowrap shrink-0"
                            >
                                + New
                            </button>
                        </div>
                    </div>
                )}
            </header>

            {editingBundle ? (
                <div className="bg-gray-800 rounded-[2.5rem] border border-gray-700 p-8 shadow-2xl">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-xl font-bold text-white">{editingBundle.id ? 'Edit Bundle' : 'New Bundle'}</h3>
                        <button onClick={() => setEditingBundle(null)} className="text-gray-400 hover:text-white text-sm font-bold uppercase">Cancel</button>
                    </div>

                    <form onSubmit={handleSaveBundle} className="space-y-8">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <FormInput label="Bundle Name" vi="Tên gói" value={editingBundle.name} onChange={(e: any) => setEditingBundle({ ...editingBundle, name: e.target.value })} required />
                            <FormInput label="Description" vi="Mô tả" value={editingBundle.description} onChange={(e: any) => setEditingBundle({ ...editingBundle, description: e.target.value })} />
                        </div>

                        <div>
                            <label className="text-[10px] text-gray-400 font-bold uppercase mb-1 block">Tags (comma separated)</label>
                            <input
                                type="text"
                                value={editingBundle.tags?.join(', ') || ''}
                                onChange={e => setEditingBundle({ ...editingBundle, tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean) })}
                                className="w-full bg-gray-800 border-none rounded-lg text-xs p-2.5 text-white focus:ring-1 focus:ring-teal-500"
                                placeholder="e.g. portrait, action, cinematic"
                            />
                            {editingBundle.tags && editingBundle.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-2">
                                    {editingBundle.tags.map((t, i) => <span key={i} className="text-[9px] bg-teal-900 text-teal-300 px-1.5 py-0.5 rounded border border-teal-500/20">{t}</span>)}
                                </div>
                            )}
                        </div>

                        <div className="space-y-4">
                            <div className="flex justify-between items-end border-b border-gray-700 pb-2">
                                <label className="text-sm font-bold text-teal-400 uppercase tracking-widest">Shots List</label>
                                <button type="button" onClick={handleAddShot} className="text-xs bg-gray-700 hover:bg-teal-600 hover:text-white px-3 py-1.5 rounded-lg transition-all font-bold">+ Add Shot</button>
                            </div>

                            {editingBundle.shots.map((shot, idx) => (
                                <div key={idx} className="bg-gray-900/50 p-6 rounded-2xl border border-gray-700/50 relative group">
                                    <button type="button" onClick={() => handleRemoveShot(idx)} className="absolute top-4 right-4 text-gray-600 hover:text-red-500 transition-colors"><TrashIcon /></button>
                                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                                        <div>
                                            <label className="text-[9px] text-gray-500 uppercase font-bold block mb-1">Role</label>
                                            <select value={shot.role} onChange={e => updateShot(idx, 'role', e.target.value)} className="w-full bg-gray-800 border-none rounded-lg text-xs p-2 text-white">
                                                <option value="establishing">Establishing</option>
                                                <option value="action">Action</option>
                                                <option value="detail">Detail</option>
                                                <option value="closing">Closing</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-[9px] text-gray-500 uppercase font-bold block mb-1">Type</label>
                                            <input type="text" value={shot.shot_type} onChange={e => updateShot(idx, 'shot_type', e.target.value)} className="w-full bg-gray-800 border-none rounded-lg text-xs p-2 text-white" placeholder="e.g. Wide, Close-up" />
                                        </div>
                                        <div>
                                            <label className="text-[9px] text-gray-500 uppercase font-bold block mb-1">Angle</label>
                                            <input type="text" value={shot.camera_angle} onChange={e => updateShot(idx, 'camera_angle', e.target.value)} className="w-full bg-gray-800 border-none rounded-lg text-xs p-2 text-white" placeholder="e.g. Eye-level" />
                                        </div>
                                        <div className="col-span-2 md:col-span-1 lg:col-span-2">
                                            <label className="text-[9px] text-gray-500 uppercase font-bold block mb-1">Composition</label>
                                            <input type="text" value={shot.composition} onChange={e => updateShot(idx, 'composition', e.target.value)} className="w-full bg-gray-800 border-none rounded-lg text-xs p-2 text-white" placeholder="e.g. Rule of thirds" />
                                        </div>
                                        <div>
                                            <label className="text-[9px] text-gray-500 uppercase font-bold block mb-1">Focus</label>
                                            <input type="text" value={shot.focus} onChange={e => updateShot(idx, 'focus', e.target.value)} className="w-full bg-gray-800 border-none rounded-lg text-xs p-2 text-white" placeholder="e.g. Subject face" />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="flex gap-4 pt-4">
                            <button type="submit" className="flex-1 bg-teal-600 hover:bg-teal-500 text-white py-4 rounded-xl font-bold shadow-lg shadow-teal-500/20 transition-all">Save Bundle</button>
                        </div>
                    </form>
                </div>
            ) : (
                <>
                    {renderPagination()}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                        {paginatedBundles.length > 0 ? paginatedBundles.map(bundle => (
                            <div key={bundle.id} className="bg-gray-800 rounded-3xl p-6 border border-gray-700 hover:border-teal-500/50 transition-all group flex flex-col h-full">
                                <div className="flex gap-4 mb-4">
                                    <div className="flex-1 min-w-0">
                                        <div className="flex justify-between items-start mb-2">
                                            <div>
                                                <h3 className="text-xl font-bold text-white group-hover:text-teal-400 transition-colors break-words pr-2">{bundle.name}</h3>
                                                <p className="text-xs text-gray-400 mt-0.5">{bundle.shots.length} shots</p>
                                            </div>
                                        </div>
                                        <p className="text-sm text-gray-400 line-clamp-3">{bundle.description}</p>
                                    </div>

                                    {thumbnails[bundle.id] && (
                                        <div
                                            className="w-20 h-28 shrink-0 rounded-xl overflow-hidden bg-gray-900 border border-gray-700/50 group-hover:border-teal-500/30 transition-colors cursor-help"
                                            onMouseEnter={(e) => {
                                                setPreviewImage(thumbnails[bundle.id]);
                                                setMousePos({ x: e.clientX, y: e.clientY });
                                            }}
                                            onMouseMove={(e) => setMousePos({ x: e.clientX, y: e.clientY })}
                                            onMouseLeave={() => setPreviewImage(null)}
                                        >
                                            <img
                                                src={getThumbnailUrl(thumbnails[bundle.id])}
                                                alt={bundle.name}
                                                className="w-full h-full object-cover object-top"
                                                onError={(e) => {
                                                    e.currentTarget.src = thumbnails[bundle.id];
                                                }}
                                            />
                                        </div>
                                    )}
                                </div>

                                <div className="mt-auto">
                                    {bundle.tags && bundle.tags.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mb-3">
                                            {bundle.tags.map((t, i) => <span key={i} className="text-[9px] bg-teal-900/50 text-teal-300 px-1.5 py-0.5 rounded border border-teal-500/20">{t}</span>)}
                                        </div>
                                    )}
                                    <div className="bg-gray-900/50 rounded-xl p-3 space-y-2">
                                        {bundle.shots.slice(0, 3).map((s, i) => (
                                            <div key={i} className="flex items-center gap-2 text-xs text-gray-500">
                                                <div className="w-1.5 h-1.5 rounded-full bg-teal-500/50"></div>
                                                <span className="uppercase font-bold text-[10px] w-16 shrink-0">{s.role}</span>
                                                <span className="truncate">{s.shot_type}, {s.focus}</span>
                                            </div>
                                        ))}
                                        {bundle.shots.length > 3 && (
                                            <div className="text-[10px] text-center text-gray-600 font-bold uppercase pt-1">+{bundle.shots.length - 3} more shots</div>
                                        )}
                                    </div>

                                    <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-gray-700/50">
                                        {onAddToQueue && (
                                            <button
                                                onClick={() => {
                                                    setTargetBundle(bundle);
                                                    setShowBatchModal(true);
                                                }}
                                                className="p-2 bg-gray-900 rounded-lg text-purple-400 hover:bg-purple-600 hover:text-white transition-all shadow-sm"
                                                title="Generate with this bundle"
                                            >
                                                <MagicIcon className="w-4 h-4" />
                                            </button>
                                        )}
                                        <button
                                            onClick={() => setEditingBundle(bundle)}
                                            className="p-2 bg-gray-900 rounded-lg text-teal-400 hover:bg-teal-600 hover:text-white transition-all shadow-sm"
                                            title="Edit Bundle"
                                        >
                                            <EditIcon className="w-4 h-4" />
                                        </button>
                                        <button
                                            onClick={() => setBundleToDelete(bundle)}
                                            className="p-2 bg-gray-900 rounded-lg text-gray-500 hover:bg-red-600 hover:text-white transition-all shadow-sm"
                                            title="Delete Bundle"
                                        >
                                            <TrashIcon className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )) : (
                            <div className="col-span-full text-center py-20 text-gray-500 border border-dashed border-gray-700 rounded-3xl">
                                No bundles found matching "{searchTerm}"
                            </div>
                        )}
                    </div>

                    {renderPagination()}
                </>
            )}

            {
                bundleToDelete && (
                    <ConfirmModal
                        title="Delete Bundle"
                        message={`Are you sure you want to delete "${bundleToDelete.name}"? This action cannot be undone.`}
                        confirmText="Delete Bundle"
                        isDanger
                        onConfirm={async () => {
                            setBundles(bundles.filter(b => b.id !== bundleToDelete.id));

                            // Delete from backend
                            const { persistenceService } = await import('../services/persistenceService');
                            await persistenceService.deleteShotBundle(bundleToDelete.id);

                            setBundleToDelete(null);
                            addToast(`Deleted bundle "${bundleToDelete.name}"`, 'success');
                        }}
                        onCancel={() => setBundleToDelete(null)}
                    />
                )
            }

            {importProgress && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
                    <div className="bg-gray-800 rounded-2xl p-6 border border-gray-700 w-80">
                        <h3 className="text-lg font-bold mb-4">Importing Shot Bundles...</h3>
                        <div className="w-full bg-gray-700 rounded-full h-2 mb-2">
                            <div className="bg-teal-500 h-2 rounded-full transition-all" style={{ width: `${(importProgress.current / importProgress.total) * 100}%` }}></div>
                        </div>
                        <p className="text-sm text-gray-400 text-center">{importProgress.current} / {importProgress.total}</p>
                    </div>
                </div>
            )}

            {/* Batch Generation Modal */}
            {showBatchModal && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-gray-800 border border-gray-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-6">
                            <h3 className="text-xl font-bold text-white mb-2">Generate Shots</h3>
                            <p className="text-gray-400 text-sm mb-6">
                                Generate shots for {targetBundle ? (
                                    <span className="text-purple-400 font-bold">"{targetBundle.name}"</span>
                                ) : (
                                    <span className="text-teal-400 font-bold">{filteredBundles.length} filtered bundles</span>
                                )}.
                            </p>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Select Target Scene</label>
                                    <SearchableSelect
                                        options={[...(scenes || [])].sort((a, b) => a.name.localeCompare(b.name)).map(s => ({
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
                                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Select Outfit (Optional)</label>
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
                                        value={selectedBatchOutfitId}
                                        onChange={setSelectedBatchOutfitId}
                                        placeholder="Choose an outfit..."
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
                                disabled={!selectedBatchSceneId}
                                className="px-4 py-2 rounded-lg text-sm font-bold text-white bg-purple-600 hover:bg-purple-500 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                            >
                                {targetBundle ? 'Generate' : 'Generate All'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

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
        </div >
    );
};
