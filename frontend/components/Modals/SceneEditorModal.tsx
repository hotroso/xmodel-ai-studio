import React, { useState } from 'react';
import { Scene, ShotBundle, Shot, Outfit, Category } from '../../types';
import { persistenceService } from '../../services/persistenceService';
import { FormInput, Section } from '../Shared/UIComponents';
import { CameraIcon, CodeIcon } from '../Shared/Icons';
import { SearchableSelect } from '../Shared/SearchableSelect';
import { ConfirmModal } from './ConfirmModal';
import { useToast } from '../../hooks/useToast';

interface SceneEditorModalProps {
    editingScene: Scene | null;
    onClose: () => void;
    onSave: (scene: Scene) => void;
    shotBundles: ShotBundle[];
    categories: Category[];
    onCategoryCreate: () => void;
}

export const SceneEditorModal: React.FC<SceneEditorModalProps> = ({ editingScene, onClose, onSave, shotBundles, categories, onCategoryCreate }) => {
    const { addToast } = useToast();

    // Error Modal State
    const [errorModal, setErrorModal] = useState<{ show: boolean; title: string; message: string }>({ show: false, title: '', message: '' });
    const [inputModal, setInputModal] = useState<{ isOpen: boolean; title: string; placeholder: string; onConfirm: (value: string) => void; } | null>(null);

    // Shot Bundle Filter State

    // JSON Mode State
    const [isJsonMode, setIsJsonMode] = useState(false);
    const [fullJson, setFullJson] = useState('');

    // Outfit Logic
    const [availableOutfits, setAvailableOutfits] = useState<Outfit[]>([]);

    // Category Logic
    const [categoryId, setCategoryId] = useState<string>(editingScene?.categoryId || '');
    const handleCreateCategory = async () => {
        const name = window.prompt("Enter new category name:");
        if (name) {
            const newCat: Category = {
                id: `cat_${Date.now()}`,
                name: name,
                created_at: new Date().toISOString()
            };
            await persistenceService.saveCategory(newCat);
            onCategoryCreate();
            setCategoryId(newCat.id); // Auto-select new category
        }
    };

    React.useEffect(() => {
        persistenceService.loadOutfits().then(data => setAvailableOutfits(data || []));
    }, []);

    const toggleJsonMode = () => {
        if (!isJsonMode) {
            // ENTER JSON MODE:
            // Construct a "current state" object to show to user.
            // Note: Since we use uncontrolled inputs, we can't easily grab unsaved form changes.
            // We will fallback to showing the 'editingScene' (or default new) + current shots state.

            const currentScene: Scene = editingScene ? { ...editingScene } : {
                id: `scene_${Date.now()}`,
                name: '',
                action: '',
                setting: '',
                view: 'front view',
                props: '',
                lighting: ''
            };

            setFullJson(JSON.stringify(currentScene, null, 2));
            setIsJsonMode(true);
        } else {
            // EXIT JSON MODE:
            setIsJsonMode(false);
        }
    };

    // Shared Save Handler (handles both modes)
    const handleSave = (e?: React.FormEvent) => {
        if (e) e.preventDefault();

        if (isJsonMode) {
            // Save from JSON
            try {
                const parsed = JSON.parse(fullJson);
                // Enforce IDs if missing
                if (!parsed.id) parsed.id = `scene_${Date.now()}`;

                parsed.categoryId = undefined; // JSON source handles raw, but let's ensure cleanup if needed

                onSave(parsed);
            } catch (err) {
                setErrorModal({
                    show: true,
                    title: 'Invalid JSON',
                    message: 'Invalid JSON data. Please check syntax and try again.'
                });
                return;
            }
        } else {
            // Save from Form
            const form = e!.currentTarget as HTMLFormElement;
            const formData = new FormData(form);

            const newScene: Scene = {
                id: editingScene?.id || `scene_${Date.now()}`,
                name: formData.get('name') as string,
                action: formData.get('action') as string,
                setting: formData.get('setting') as string,
                view: formData.get('view') as string,
                props: formData.get('props') as string,
                lighting: formData.get('lighting') as string,
                categoryId: categoryId || undefined
            };
            onSave(newScene);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4 overflow-y-auto">
            <div className={`bg-gray-800 border border-white/10 w-full max-w-2xl rounded-[2.5rem] overflow-hidden shadow-2xl my-10 animate-in zoom-in-95 duration-300 ${isJsonMode ? 'h-[90vh]' : ''}`}>

                {/* Header */}
                <div className="flex justify-between items-center p-8 lg:p-10 pb-0">
                    <h3 className="text-2xl font-bold">{isJsonMode ? 'Edit JSON Source' : (editingScene ? 'Edit Scenario' : 'New Scenario')}</h3>
                    <button
                        type="button"
                        onClick={toggleJsonMode}
                        className={`p-2 rounded-lg transition-colors ${isJsonMode ? 'bg-teal-500/20 text-teal-400' : 'bg-gray-700 text-gray-400 hover:text-white'}`}
                        title={isJsonMode ? "Switch to Form View" : "Edit as JSON"}
                    >
                        <CodeIcon className="w-6 h-6" />
                    </button>
                </div>

                {isJsonMode ? (
                    // JSON View
                    <div className="p-8 lg:p-10 h-full flex flex-col">
                        <div className="flex-1 relative">
                            <textarea
                                value={fullJson}
                                onChange={e => setFullJson(e.target.value)}
                                className="w-full h-[60vh] bg-gray-950 font-mono text-sm text-green-400 p-6 rounded-xl border border-gray-700 focus:border-teal-500 outline-none resize-none leading-relaxed tracking-wide custom-scrollbar"
                                spellCheck={false}
                            />
                            <div className="absolute top-4 right-4 text-xs text-gray-600 font-mono pointer-events-none">RAW JSON EDITOR</div>
                        </div>

                        <div className="mt-8 flex gap-4">
                            <button type="button" onClick={onClose} className="flex-1 bg-gray-700 hover:bg-gray-600 py-4 rounded-2xl font-bold transition-all text-white">Discard</button>
                            <button type="button" onClick={() => handleSave()} className="flex-1 bg-teal-600 hover:bg-teal-500 text-white py-4 rounded-2xl font-bold shadow-lg shadow-teal-500/20 transition-all">Save Changes</button>
                        </div>
                    </div>
                ) : (
                    // Form View
                    <form onSubmit={handleSave} className="p-8 lg:p-10 pt-6 max-h-[85vh] overflow-y-auto custom-scrollbar">

                        <div className="space-y-6">
                            <Section title="Basic Info" vi="Thông tin cơ bản" icon={<div className="w-1 h-1 bg-teal-500 rounded-full" />}>
                                <div className="space-y-4">
                                    <FormInput label="Title" vi="Tên bối cảnh" name="name" defaultValue={editingScene?.name} required />
                                    <FormInput label="Action Prompt" vi="Hành động" name="action" defaultValue={editingScene?.action} required isTextArea />
                                    <FormInput label="Setting/Environment" vi="Bối cảnh" name="setting" defaultValue={editingScene?.setting} required isTextArea />
                                    <div className="grid grid-cols-2 gap-4 lg:gap-6">
                                        <FormInput label="Viewpoint" vi="Góc nhìn" name="view" defaultValue={editingScene?.view} />
                                        <FormInput label="Lighting" vi="Ánh sáng" name="lighting" defaultValue={editingScene?.lighting} />
                                    </div>

                                    {/* Category Section */}
                                    <div className="bg-gray-900/30 p-4 rounded-xl border border-gray-700/50">
                                        <div className="flex justify-between items-center mb-2">
                                            <div className="text-xs font-bold text-teal-400 uppercase tracking-widest">Category</div>
                                            <button type="button" onClick={handleCreateCategory} className="text-[10px] bg-teal-900/50 hover:bg-teal-600 text-teal-300 hover:text-white px-2 py-1 rounded transition-all border border-teal-500/30 font-bold uppercase">+ New Category</button>
                                        </div>
                                        <select
                                            value={categoryId}
                                            onChange={e => setCategoryId(e.target.value)}
                                            className="w-full bg-gray-800 border-none rounded-lg text-xs p-2.5 text-white focus:ring-1 focus:ring-teal-500"
                                        >
                                            <option value="">-- No Category --</option>
                                            {categories.map(c => (
                                                <option key={c.id} value={c.id}>{c.name}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <FormInput label="Props" vi="Đạo cụ" name="props" defaultValue={editingScene?.props || ''} />
                                </div>
                            </Section>

                        </div>

                        <div className="mt-8 lg:mt-12 flex gap-4 sticky bottom-0 bg-gray-800 pt-4 border-t border-gray-700">
                            <button type="button" onClick={onClose} className="flex-1 bg-gray-700 hover:bg-gray-600 py-4 rounded-2xl font-bold transition-all text-white">Discard</button>
                            <button type="submit" className="flex-1 bg-teal-600 hover:bg-teal-500 text-white py-4 rounded-2xl font-bold shadow-lg shadow-teal-500/20 transition-all">Save Changes</button>
                        </div>
                    </form>
                )}
            </div>

            {/* Input Modal */}
            {inputModal && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
                    <div className="bg-gray-800 border border-gray-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
                        <div className="p-6">
                            <h3 className="text-xl font-bold text-white mb-4">{inputModal.title}</h3>
                            <input
                                id="category-input"
                                type="text"
                                placeholder={inputModal.placeholder}
                                className="w-full bg-gray-900 border border-gray-600 rounded-lg p-3 text-white focus:border-teal-500 outline-none"
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        const value = (e.target as HTMLInputElement).value;
                                        inputModal.onConfirm(value);
                                    } else if (e.key === 'Escape') {
                                        setInputModal(null);
                                    }
                                }}
                                autoFocus
                            />
                        </div>
                        <div className="bg-gray-900/50 p-4 flex gap-3 justify-end border-t border-gray-700">
                            <button onClick={() => setInputModal(null)} className="px-4 py-2 rounded-lg text-sm font-bold text-gray-400 hover:bg-gray-800 transition-all">Cancel</button>
                            <button
                                onClick={() => {
                                    const input = document.getElementById('category-input') as HTMLInputElement;
                                    inputModal.onConfirm(input?.value || '');
                                }}
                                className="px-4 py-2 rounded-lg text-sm font-bold text-white bg-teal-600 hover:bg-teal-500 shadow-lg transition-all"
                            >
                                Create
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Error Modal */}
            {errorModal.show && (
                <ConfirmModal
                    title={errorModal.title}
                    message={errorModal.message}
                    onConfirm={() => setErrorModal({ show: false, title: '', message: '' })}
                    onCancel={() => setErrorModal({ show: false, title: '', message: '' })}
                    confirmText="OK"
                    cancelText=""
                    isDanger={true}
                />
            )}
        </div>
    );
};
