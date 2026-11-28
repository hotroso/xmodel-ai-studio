
import React from 'react';
import { Scene, GenerationState } from '../types';
import { SearchIcon, GalleryIcon, PromptIcon, ImageIcon, EditIcon, CopyIcon, TrashIcon, UploadIcon } from './Shared/Icons';

interface SceneLibraryProps {
    searchTerm: string;
    setSearchTerm: (term: string) => void;
    importJsonRef: React.RefObject<HTMLInputElement | null>;
    handleImportJson: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onAddScene: () => void;
    sceneUploadRef: React.RefObject<HTMLInputElement | null>;
    handleUploadToScene: (e: React.ChangeEvent<HTMLInputElement>) => void;
    currentPage: number;
    setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
    filteredScenes: Scene[];
    activeProfileId: string;
    genState: GenerationState;
    handleViewPrompt: (scene: Scene) => void;
    setViewingSceneImages: (scene: Scene) => void;
    setEditingScene: (scene: Scene) => void;
    handleCloneScene: (scene: Scene) => void;
    handleDeleteScene: (id: string) => void;
    handleTriggerSceneUpload: (id: string) => void;
    handleAddToQueue: (id: string) => void;
    ITEMS_PER_PAGE: number;
    onExportScenes: () => void;
    importExcludeImages: boolean;
    setImportExcludeImages: (v: boolean) => void;
    // New Props for Outfit Management
    sceneOutfits: Record<string, string>;
    onTriggerOutfitUpload: (id: string) => void;
    onRemoveOutfit: (id: string) => void;
    imageCounts: Record<string, number>;
}

export const SceneLibrary: React.FC<SceneLibraryProps> = ({
    searchTerm, setSearchTerm, importJsonRef, handleImportJson, onAddScene,
    sceneUploadRef, handleUploadToScene, currentPage, setCurrentPage,
    filteredScenes, activeProfileId, genState,
    handleViewPrompt, setViewingSceneImages, setEditingScene,
    handleCloneScene, handleDeleteScene, handleTriggerSceneUpload, handleAddToQueue,
    ITEMS_PER_PAGE,
    onExportScenes,
    importExcludeImages,
    setImportExcludeImages,
    sceneOutfits,
    onTriggerOutfitUpload,
    onRemoveOutfit,
    imageCounts
}) => {

    const indexOfLastScene = currentPage * ITEMS_PER_PAGE;
    const indexOfFirstScene = indexOfLastScene - ITEMS_PER_PAGE;
    const currentScenes = filteredScenes.slice(indexOfFirstScene, indexOfLastScene);
    const totalPages = Math.ceil(filteredScenes.length / ITEMS_PER_PAGE);

    const renderPagination = () => {
        if (totalPages <= 1) return null;

        return (
            <div className="flex justify-center items-center gap-2 mb-8 flex-wrap">
                <button
                    onClick={() => { setCurrentPage(1); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                    disabled={currentPage === 1}
                    className="p-3 bg-gray-800 border border-gray-700 rounded-xl text-gray-400 hover:bg-gray-700 hover:text-white disabled:opacity-30 transition-all"
                    title="First"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" /></svg>
                </button>

                <button
                    onClick={() => { setCurrentPage(p => Math.max(1, p - 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                    disabled={currentPage === 1}
                    className="p-3 bg-gray-800 border border-gray-700 rounded-xl text-gray-400 hover:bg-gray-700 hover:text-white disabled:opacity-30 transition-all"
                    title="Previous"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" /></svg>
                </button>

                <div className="flex items-center gap-2 px-4 py-2 bg-gray-900/50 rounded-xl border border-gray-800">
                    <span className="text-xl font-black text-teal-400">{currentPage}</span>
                    <span className="text-gray-600">/</span>
                    <span className="text-sm font-bold text-gray-400">{totalPages}</span>
                </div>

                <button
                    onClick={() => { setCurrentPage(p => Math.min(totalPages, p + 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                    disabled={currentPage === totalPages}
                    className="p-3 bg-gray-800 border border-gray-700 rounded-xl text-gray-400 hover:bg-gray-700 hover:text-white disabled:opacity-30 transition-all"
                    title="Next"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" /></svg>
                </button>

                <button
                    onClick={() => { setCurrentPage(totalPages); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                    disabled={currentPage === totalPages}
                    className="p-3 bg-gray-800 border border-gray-700 rounded-xl text-gray-400 hover:bg-gray-700 hover:text-white disabled:opacity-30 transition-all"
                    title="Last"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 5l7 7-7 7M5 5l7 7-7 7" /></svg>
                </button>
            </div>
        );
    };

    return (
        <div className="animate-in fade-in duration-500 pb-20">
            <header className="mb-10 space-y-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <h2 className="text-2xl lg:text-3xl font-bold mb-2">Scenario Library</h2>
                        <p className="text-gray-400 text-sm">Quản lý bối cảnh & Trang phục cố định.</p>
                    </div>
                    <div className="flex flex-wrap gap-2 w-full md:w-auto">
                        <div className="relative flex-1 md:w-64">
                            <input
                                type="text"
                                placeholder="Search scenes..."
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 pl-10 py-3 text-sm focus:border-teal-500 outline-none"
                            />
                            <SearchIcon className="w-4 h-4 text-gray-500 absolute left-3 top-3.5" />
                        </div>
                        <input type="file" ref={importJsonRef} className="hidden" accept=".json" onChange={handleImportJson} />
                        <button onClick={() => importJsonRef.current?.click()} className="bg-gray-800 hover:bg-gray-700 text-teal-400 border border-teal-500/30 px-5 py-3 rounded-xl font-bold transition-all">Import JSON</button>
                        <button onClick={onAddScene} className="bg-teal-600 hover:bg-teal-500 text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-teal-500/20 transition-all">+ New Scene</button>
                    </div>
                </div>
            </header>

            <input type="file" ref={sceneUploadRef} className="hidden" accept="image/*" onChange={handleUploadToScene} />

            {renderPagination()}

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-8 mb-10">
                {currentScenes.map(scene => {
                    const isGenerating = genState.currentSceneId === scene.id;
                    const isInQueue = genState.queue.some(q => q.sceneId === scene.id && q.profileId === activeProfileId);
                    const imageCount = imageCounts[scene.id] || 0;
                    const outfitImage = sceneOutfits[scene.id];

                    return (
                        <div key={scene.id} className="bg-gray-800 rounded-3xl border border-gray-700 overflow-hidden hover:border-teal-500/50 transition-all group flex flex-col relative shadow-2xl">
                            <div className="h-64 bg-gray-900 relative overflow-hidden">
                                <div className="w-full h-full flex flex-col items-center justify-center text-gray-700 bg-gray-900 opacity-40"><GalleryIcon className="w-12 h-12" /></div>

                                {imageCount > 0 && (
                                    <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-bold text-white border border-white/10 z-10">
                                        {imageCount} IMAGES
                                    </div>
                                )}

                                {/* Outfit Indicator */}
                                {outfitImage && (
                                    <div className="absolute top-12 left-4 group/outfit z-10">
                                        <div className="bg-teal-600/90 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-black text-white border border-teal-400/30 flex items-center gap-2 cursor-help">
                                            <div className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
                                            OUTFIT LOCKED
                                        </div>
                                        {/* Preview on hover */}
                                        <div className="absolute top-full left-0 mt-2 opacity-0 group-hover/outfit:opacity-100 transition-opacity bg-gray-900 p-2 rounded-xl border border-teal-500/50 w-24 shadow-2xl pointer-events-none">
                                            <img src={outfitImage} className="w-full h-auto rounded-lg" />
                                        </div>
                                    </div>
                                )}

                                <div className="absolute top-4 right-4 flex flex-col gap-2">
                                    <button title="Xem prompt" onClick={() => handleViewPrompt(scene)} className="bg-black/60 backdrop-blur-md p-2 rounded-xl text-teal-400 hover:bg-teal-500 hover:text-white transition-all"><PromptIcon className="w-4 h-4" /></button>
                                    <button title="Xem gallery" onClick={() => setViewingSceneImages(scene)} className="bg-black/60 backdrop-blur-md p-2 rounded-xl text-yellow-400 hover:bg-yellow-500 hover:text-white transition-all"><ImageIcon className="w-4 h-4" /></button>
                                    <button title="Edit Scene" onClick={() => setEditingScene(scene)} className="bg-black/60 backdrop-blur-md p-2 rounded-xl text-gray-400 hover:text-white transition-all"><EditIcon className="w-4 h-4" /></button>
                                    <button title="Clone" onClick={() => handleCloneScene(scene)} className="bg-black/60 backdrop-blur-md p-2 rounded-xl text-gray-400 hover:text-teal-400 transition-all"><CopyIcon /></button>
                                    <button title="Delete" onClick={() => handleDeleteScene(scene.id)} className="bg-black/60 backdrop-blur-md p-2 rounded-xl text-red-400 hover:bg-red-600 hover:text-white transition-all"><TrashIcon /></button>
                                </div>
                                <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-gray-900 to-transparent"><h4 className="font-bold text-xl text-white truncate">{scene.name}</h4></div>
                            </div>
                            
                            <div className="p-5 flex-1 space-y-4">
                                <p className="text-xs text-gray-400 italic line-clamp-2 leading-relaxed">"{scene.action}"</p>
                                
                                {/* Outfit Controls */}
                                <div className="pt-2 border-t border-gray-700/50 flex items-center justify-between">
                                    <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Consistency Lock</span>
                                    <div className="flex gap-1">
                                        {outfitImage ? (
                                            <button 
                                                onClick={() => onRemoveOutfit(scene.id)}
                                                className="bg-red-900/20 hover:bg-red-900/40 text-red-500 p-2 rounded-lg transition-all border border-red-500/20"
                                                title="Remove Outfit Lock"
                                            >
                                                <TrashIcon className="w-3.5 h-3.5" />
                                            </button>
                                        ) : (
                                            <button 
                                                onClick={() => onTriggerOutfitUpload(scene.id)}
                                                className="bg-teal-900/20 hover:bg-teal-600/40 text-teal-400 hover:text-white px-3 py-1.5 rounded-lg transition-all border border-teal-500/20 text-[10px] font-bold uppercase"
                                            >
                                                + Set Outfit
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="p-5 bg-gray-900/50 border-t border-gray-700 flex items-center gap-2">
                                <button title="Upload manually" onClick={() => handleTriggerSceneUpload(scene.id)} className="p-2.5 bg-gray-800 hover:bg-teal-600/20 text-teal-400 rounded-xl transition-all border border-gray-700"><UploadIcon className="w-4 h-4" /></button>
                                <button onClick={() => handleAddToQueue(scene.id)} disabled={isGenerating || isInQueue} className={`flex-1 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${isGenerating ? 'bg-teal-700/50 text-white animate-pulse' : isInQueue ? 'bg-gray-700 text-gray-500' : 'bg-teal-600 hover:bg-teal-500 text-white shadow-lg shadow-teal-500/10'}`}>{isGenerating ? 'Generating...' : isInQueue ? 'In Queue' : 'Batch Generate'}</button>
                            </div>
                        </div>
                    );
                })}
            </div>

            {renderPagination()}
        </div>
    );
};
