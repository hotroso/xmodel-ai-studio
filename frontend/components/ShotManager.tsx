import React, { useState, useEffect, useCallback } from 'react';
import { Shot } from '../types';
import { FormInput } from './Shared/UIComponents';
import { EditIcon, TrashIcon, SearchIcon, RefreshIcon } from './Shared/Icons';
import { ConfirmModal } from './Modals/ConfirmModal';
import { persistenceService } from '../services/persistenceService';

interface ShotManagerProps {
    addToast: (message: string, type: 'success' | 'error' | 'info') => void;
}

export const ShotManager: React.FC<ShotManagerProps> = ({ addToast }) => {
    const [shots, setShots] = useState<Shot[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [totalShots, setTotalShots] = useState(0);
    const [editingShot, setEditingShot] = useState<Shot | null>(null);
    const [shotToDelete, setShotToDelete] = useState<Shot | null>(null);
    const ITEMS_PER_PAGE = 9;

    const fetchShots = useCallback(async () => {
        setIsLoading(true);
        try {
            const [data, count] = await Promise.all([
                persistenceService.loadShots(currentPage, ITEMS_PER_PAGE, searchTerm),
                persistenceService.getShotsCount(searchTerm)
            ]);
            setShots(data);
            setTotalShots(count);
        } catch (err) {
            addToast("Failed to load shots", "error");
        } finally {
            setIsLoading(false);
        }
    }, [currentPage, searchTerm, addToast]);

    useEffect(() => {
        fetchShots();
    }, [fetchShots]);

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm]);

    const handleSaveShot = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingShot) return;

        try {
            const shotToSave = editingShot.shot_id
                ? editingShot
                : { ...editingShot, shot_id: `shot_${Date.now()}` };

            await persistenceService.saveShot(shotToSave);
            setEditingShot(null);
            fetchShots();
            addToast('Shot saved successfully', 'success');
        } catch (err) {
            addToast('Failed to save shot', 'error');
        }
    };

    const totalPages = Math.ceil(totalShots / ITEMS_PER_PAGE);

    return (
        <div className="animate-in fade-in duration-500 pb-20">
            <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                <div>
                    <h2 className="text-2xl lg:text-3xl font-bold mb-2">Shot Manager</h2>
                    <p className="text-gray-400 text-sm">Manage individual shots and their properties.</p>
                </div>
                {!editingShot && (
                    <div className="flex gap-2 items-center w-full md:w-auto">
                        <div className="relative flex-1 md:w-64">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <SearchIcon className="w-4 h-4 text-gray-400" />
                            </div>
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="Search shots..."
                                className="bg-gray-900 border border-gray-700 text-gray-300 text-sm rounded-xl focus:ring-teal-500 focus:border-teal-500 block w-full pl-10 p-2.5"
                            />
                        </div>

                        <button
                            onClick={fetchShots}
                            className="bg-gray-800 hover:bg-gray-700 text-gray-300 p-2.5 rounded-xl border border-gray-700 transition-all"
                            title="Refresh"
                        >
                            <RefreshIcon className="w-5 h-5" />
                        </button>

                        <button
                            onClick={() => setEditingShot({
                                shot_id: '',
                                shot_name: '',
                                role: '',
                                shot_type: '',
                                camera_angle: '',
                                composition: '',
                                focus: ''
                            })}
                            className="bg-teal-600 hover:bg-teal-500 text-white px-6 py-2.5 rounded-xl font-bold shadow-lg shadow-teal-500/20 transition-all whitespace-nowrap"
                        >
                            + New Shot
                        </button>
                    </div>
                )}
            </header>

            {editingShot ? (
                <div className="bg-gray-800 rounded-[2.5rem] border border-gray-700 p-8 shadow-2xl max-w-2xl mx-auto">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-xl font-bold text-white">{editingShot.shot_id ? 'Edit Shot' : 'New Shot'}</h3>
                        <button onClick={() => setEditingShot(null)} className="text-gray-400 hover:text-white text-sm font-bold uppercase transition-colors">Cancel</button>
                    </div>

                    <form onSubmit={handleSaveShot} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="md:col-span-2">
                            <FormInput label="Shot Name" value={editingShot.shot_name || ''} onChange={(e: any) => setEditingShot({ ...editingShot, shot_name: e.target.value })} required />
                        </div>
                        <FormInput label="Role" value={editingShot.role} onChange={(e: any) => setEditingShot({ ...editingShot, role: e.target.value })} required />
                        <FormInput label="Shot Type" value={editingShot.shot_type} onChange={(e: any) => setEditingShot({ ...editingShot, shot_type: e.target.value })} required />
                        <FormInput label="Camera Angle" value={editingShot.camera_angle} onChange={(e: any) => setEditingShot({ ...editingShot, camera_angle: e.target.value })} required />
                        <FormInput label="Composition" value={editingShot.composition} onChange={(e: any) => setEditingShot({ ...editingShot, composition: e.target.value })} required />
                        <div className="md:col-span-2">
                            <FormInput label="Focus" value={editingShot.focus} onChange={(e: any) => setEditingShot({ ...editingShot, focus: e.target.value })} required />
                        </div>

                        <div className="md:col-span-2 pt-4">
                            <button type="submit" className="w-full bg-teal-600 hover:bg-teal-500 text-white py-4 rounded-xl font-bold shadow-lg shadow-teal-500/20 transition-all">
                                {editingShot.shot_id ? 'Update Shot' : 'Create Shot'}
                            </button>
                        </div>
                    </form>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                        {isLoading ? (
                            Array(6).fill(0).map((_, i) => (
                                <div key={i} className="bg-gray-800/50 h-56 rounded-3xl border border-gray-700 animate-pulse" />
                            ))
                        ) : shots.length > 0 ? shots.map(shot => (
                            <div key={shot.shot_id} className="bg-gray-800 rounded-3xl p-6 border border-gray-700 hover:border-teal-500/50 transition-all group flex flex-col justify-between">
                                <div>
                                    <div className="flex justify-between items-start mb-4">
                                        <h3 className="text-xl font-bold text-white group-hover:text-teal-400 transition-colors truncate pr-2">{shot.shot_name || 'Unnamed Shot'}</h3>
                                        <div className="flex gap-2">
                                            <button onClick={() => setEditingShot(shot)} className="p-2 bg-gray-900 rounded-lg text-teal-400 hover:bg-teal-600 hover:text-white transition-all"><EditIcon className="w-4 h-4" /></button>
                                            <button onClick={() => setShotToDelete(shot)} className="p-2 bg-gray-900 rounded-lg text-gray-500 hover:bg-red-600 hover:text-white transition-all"><TrashIcon className="w-4 h-4" /></button>
                                        </div>
                                    </div>
                                    <div className="space-y-2 text-sm">
                                        <div className="flex justify-between"><span className="text-gray-400">Role:</span> <span className="text-gray-200">{shot.role}</span></div>
                                        <div className="flex justify-between"><span className="text-gray-400">Type:</span> <span className="text-gray-200">{shot.shot_type}</span></div>
                                        <div className="flex justify-between"><span className="text-gray-400">Angle:</span> <span className="text-gray-200">{shot.camera_angle}</span></div>
                                        <div className="flex justify-between items-start">
                                            <span className="text-gray-400">Focus:</span>
                                            <span className="text-gray-200 text-right ml-4 line-clamp-2" title={shot.focus}>{shot.focus}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )) : (
                            <div className="col-span-full text-center py-20 text-gray-500 border border-dashed border-gray-700 rounded-3xl">
                                {searchTerm ? `No shots found matching "${searchTerm}"` : 'No shots available. Click "+ New Shot" to create one.'}
                            </div>
                        )}
                    </div>

                    {totalPages > 1 && (
                        <div className="flex justify-center items-center gap-4">
                            <button
                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                disabled={currentPage === 1}
                                className="px-4 py-2 bg-gray-800 border border-gray-700 rounded-xl disabled:opacity-30 text-sm font-bold hover:bg-gray-700 transition-colors"
                            >
                                Previous
                            </button>
                            <span className="text-sm font-bold text-gray-400">Page {currentPage} of {totalPages}</span>
                            <button
                                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                disabled={currentPage === totalPages}
                                className="px-4 py-2 bg-gray-800 border border-gray-700 rounded-xl disabled:opacity-30 text-sm font-bold hover:bg-gray-700 transition-colors"
                            >
                                Next
                            </button>
                        </div>
                    )}
                </>
            )}

            {shotToDelete && (
                <ConfirmModal
                    title="Delete Shot"
                    message={`Are you sure you want to delete "${shotToDelete.shot_name}"?`}
                    confirmText="Delete"
                    isDanger
                    onConfirm={async () => {
                        try {
                            await persistenceService.deleteShot(shotToDelete.shot_id);
                            fetchShots();
                            setShotToDelete(null);
                            addToast('Shot deleted successfully', 'success');
                        } catch (err) {
                            addToast('Failed to delete shot', 'error');
                        }
                    }}
                    onCancel={() => setShotToDelete(null)}
                />
            )}
        </div>
    );
};
