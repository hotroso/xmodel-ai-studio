import React, { useState } from 'react';
import { ShotBundle, Shot } from '../types';
import { Section, InputGroup, FormInput } from './Shared/UIComponents';
import { EditIcon, TrashIcon, CopyIcon, CameraIcon, DownloadIcon, UploadIcon } from './Shared/Icons';
import { ConfirmModal } from './Modals/ConfirmModal';

interface ShotBundleManagerProps {
    bundles: ShotBundle[];
    setBundles: (bundles: ShotBundle[]) => void;
    addToast: (message: string, type: 'success' | 'error' | 'info') => void;
}

const INITIAL_SHOT: Shot = {
    shot_id: '',
    role: 'action',
    shot_type: 'mid shot',
    camera_angle: 'eye-level',
    composition: 'rule of thirds',
    focus: 'subject'
};

export const ShotBundleManager: React.FC<ShotBundleManagerProps> = ({ bundles, setBundles, addToast }) => {
    const [editingBundle, setEditingBundle] = useState<ShotBundle | null>(null);
    const fileInputRef = React.useRef<HTMLInputElement>(null);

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

    const handleImportBundles = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const importedBundles = JSON.parse(event.target?.result as string);
                if (Array.isArray(importedBundles)) {
                    // Generate ID if missing and save to backend
                    const { persistenceService } = await import('../services/persistenceService');
                    const merged = [...bundles];
                    
                    for (const bundle of importedBundles) {
                        // Generate ID if missing
                        if (!bundle.id) {
                            bundle.id = `bundle_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
                        }
                        
                        const idx = merged.findIndex(o => o.id === bundle.id);
                        if (idx >= 0) {
                            merged[idx] = bundle;
                        } else {
                            merged.push(bundle);
                        }
                        
                        // Save to backend
                        await persistenceService.saveShotBundle(bundle);
                    }
                    
                    setBundles(merged);
                    addToast(`Imported ${importedBundles.length} bundles successfully.`, 'success');
                } else {
                    addToast("Invalid JSON: Root must be an array.", 'error');
                }
            } catch (err) {
                addToast("Failed to parse JSON.", 'error');
            }
        };
        reader.readAsText(file);
        e.target.value = ""; // Reset input
    };

    const [bundleToDelete, setBundleToDelete] = useState<ShotBundle | null>(null);

    return (
        <div className="animate-in fade-in duration-500 pb-20">
            <header className="mb-10 flex justify-between items-end">
                <div>
                    <h2 className="text-2xl lg:text-3xl font-bold mb-2">Cinematic Shot Bundles</h2>
                    <p className="text-gray-400 text-sm">Create reusable shot lists for your scenes.</p>
                </div>
                {!editingBundle && (
                    <div className="flex gap-2">
                        <input
                            type="file"
                            accept=".json"
                            ref={fileInputRef}
                            onChange={handleImportBundles}
                            className="hidden"
                        />
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-3 rounded-xl font-bold border border-gray-700 transition-all flex items-center gap-2"
                            title="Import JSON"
                        >
                            <UploadIcon className="w-5 h-5" /> Import
                        </button>
                        <button
                            onClick={handleExportBundles}
                            className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-3 rounded-xl font-bold border border-gray-700 transition-all flex items-center gap-2"
                            title="Export JSON"
                        >
                            <DownloadIcon className="w-5 h-5" /> Export
                        </button>
                        <button
                            onClick={() => setEditingBundle({ id: '', name: '', description: '', shots: [INITIAL_SHOT] })}
                            className="bg-teal-600 hover:bg-teal-500 text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-teal-500/20 transition-all"
                        >
                            + New Bundle
                        </button>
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
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {bundles.map(bundle => (
                        <div key={bundle.id} className="bg-gray-800 rounded-3xl p-6 border border-gray-700 hover:border-teal-500/50 transition-all group">
                            <div className="flex justify-between items-start mb-4">
                                <div>
                                    <h3 className="text-xl font-bold text-white group-hover:text-teal-400 transition-colors">{bundle.name}</h3>
                                    <p className="text-xs text-gray-400 mt-1">{bundle.shots.length} shots</p>
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={() => setEditingBundle(bundle)} className="p-2 bg-gray-900 rounded-lg text-teal-400 hover:bg-teal-600 hover:text-white transition-all"><EditIcon className="w-4 h-4" /></button>
                                    <button onClick={() => setBundleToDelete(bundle)} className="p-2 bg-gray-900 rounded-lg text-gray-500 hover:bg-red-600 hover:text-white transition-all"><TrashIcon className="w-4 h-4" /></button>
                                </div>
                            </div>
                            <p className="text-sm text-gray-400 mb-6 line-clamp-2">{bundle.description}</p>
                            <div className="bg-gray-900/50 rounded-xl p-3 space-y-2">
                                {bundle.shots.slice(0, 3).map((s, i) => (
                                    <div key={i} className="flex items-center gap-2 text-xs text-gray-500">
                                        <div className="w-1.5 h-1.5 rounded-full bg-teal-500/50"></div>
                                        <span className="uppercase font-bold text-[10px] w-16">{s.role}</span>
                                        <span className="truncate">{s.shot_type}, {s.focus}</span>
                                    </div>
                                ))}
                                {bundle.shots.length > 3 && (
                                    <div className="text-[10px] text-center text-gray-600 font-bold uppercase pt-1">+{bundle.shots.length - 3} more shots</div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {bundleToDelete && (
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
            )}
        </div>
    );
};
