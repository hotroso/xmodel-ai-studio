import React, { useState } from 'react';
import { Scene, ShotBundle, Shot } from '../../types';
import { FormInput, Section } from '../Shared/UIComponents';
import { CameraIcon, CodeIcon } from '../Shared/Icons';
import { SearchableSelect } from '../Shared/SearchableSelect';

interface SceneEditorModalProps {
    editingScene: Scene | null;
    onClose: () => void;
    onSave: (scene: Scene) => void;
    shotBundles: ShotBundle[];
}

export const SceneEditorModal: React.FC<SceneEditorModalProps> = ({ editingScene, onClose, onSave, shotBundles }) => {
    // Standard Form State
    const [selectedBundleId, setSelectedBundleId] = useState<string>(editingScene?.shot_bundle_id || '');
    const [manualShotsJson, setManualShotsJson] = useState<string>(
        editingScene?.shots ? JSON.stringify(editingScene.shots, null, 2) : ''
    );

    // JSON Mode State
    const [isJsonMode, setIsJsonMode] = useState(false);
    const [fullJson, setFullJson] = useState('');

    const handleBundleChange = (bundleId: string) => {
        setSelectedBundleId(bundleId);

        if (bundleId) {
            const bundle = shotBundles.find(b => b.id === bundleId);
            if (bundle) {
                setManualShotsJson(JSON.stringify(bundle.shots, null, 2));
            }
        }
    };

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
                outfit_changes: '',
                lighting: '',
                shots: []
            };

            // Update shots from local state if valid
            try {
                if (manualShotsJson.trim()) {
                    currentScene.shots = JSON.parse(manualShotsJson);
                }
            } catch (e) { }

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

                // Decouple bundle ID logic
                parsed.shot_bundle_id = undefined;

                onSave(parsed);
            } catch (err) {
                alert("Invalid JSON data. Please check syntax.");
            }
        } else {
            // Save from Form
            const form = e!.currentTarget as HTMLFormElement;
            const formData = new FormData(form);

            let parsedShots: Shot[] | undefined;
            try {
                if (manualShotsJson.trim()) {
                    parsedShots = JSON.parse(manualShotsJson);
                }
            } catch (err) {
                alert("Invalid JSON format for shots!");
                return;
            }

            const newScene: Scene = {
                id: editingScene?.id || `scene_${Date.now()}`,
                name: formData.get('name') as string,
                action: formData.get('action') as string,
                setting: formData.get('setting') as string,
                view: formData.get('view') as string,
                props: formData.get('props') as string,
                outfit_changes: formData.get('outfit') as string,
                lighting: formData.get('lighting') as string,
                shots: parsedShots,
                shot_bundle_id: undefined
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
                                    <FormInput label="Outfit Changes" vi="Trang phục đặc biệt" name="outfit" defaultValue={editingScene?.outfit_changes} isTextArea />
                                    <FormInput label="Props" vi="Đạo cụ" name="props" defaultValue={editingScene?.props || ''} />
                                </div>
                            </Section>

                            <Section title="Photography Composition" vi="Góc chụp & Bố cục" icon={<CameraIcon />}>
                                <div className="space-y-4">
                                    <div>
                                        <label className="text-[10px] font-black text-teal-400 uppercase tracking-widest mb-1 block">Composition Presets (Gói góc chụp)</label>
                                        <SearchableSelect
                                            options={[
                                                { label: "-- Custom / Manual --", value: "" },
                                                ...shotBundles
                                                    .sort((a, b) => a.name.localeCompare(b.name))
                                                    .map(b => ({
                                                        label: b.name,
                                                        value: b.id,
                                                        subLabel: `${b.shots.length} shots`
                                                    }))
                                            ]}
                                            value={selectedBundleId}
                                            onChange={handleBundleChange}
                                            placeholder="Select a bundle..."
                                        />
                                    </div>

                                    <div className="relative">
                                        <label className="text-[10px] font-black text-teal-400 uppercase tracking-widest mb-1 block">Composition Details (JSON)</label>
                                        <textarea
                                            value={manualShotsJson}
                                            onChange={e => setManualShotsJson(e.target.value)}
                                            className="w-full bg-gray-950/50 border border-gray-700 rounded-xl p-4 text-xs font-mono text-green-400 h-64 focus:border-teal-500 outline-none resize-none leading-relaxed"
                                            placeholder="Enter shots JSON here..."
                                        />
                                        {manualShotsJson.trim() && (
                                            <div className="absolute top-8 right-4 text-[10px] text-gray-500 font-mono">
                                                {(() => { try { return JSON.parse(manualShotsJson).length + ' shots defined'; } catch { return 'Invalid JSON'; } })()}
                                            </div>
                                        )}
                                    </div>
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
        </div>
    );
};
