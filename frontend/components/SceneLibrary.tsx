
import React, { useState } from 'react';
import { Scene, GenerationState, ShotBundle } from '../types';
import { SearchIcon, GalleryIcon, PromptIcon, ImageIcon, EditIcon, CopyIcon, TrashIcon, UploadIcon, DownloadIcon, MagicIcon } from './Shared/Icons';
import { SceneGenerateModal } from './Modals/SceneGenerateModal';

const getThumbnailUrl = (originalUrl: string): string => {
    return originalUrl.replace(/(\.\w+)$/, '_thumb$1');
};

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
    sceneCoverUploadRef: React.RefObject<HTMLInputElement | null>;
    handleUploadSceneCover: (e: React.ChangeEvent<HTMLInputElement>) => void;
    handleTriggerSceneCoverUpload: (id: string) => void;
    onClearImageUrl: (id: string) => void;
    onToggleImageDisabled: (id: string) => void;
    ITEMS_PER_PAGE: number;
    onExportScenes: () => void;
    onExportFilteredScenes: () => void;
    onGenerateAllScenes: (scenesToGenerate: Scene[]) => void;
    importExcludeImages: boolean;
    setImportExcludeImages: (v: boolean) => void;
    sceneOutfits: Record<string, string>;
    imageCounts: Record<string, number>;
    sceneThumbnails?: Record<string, string>;
    categories: any[];
    selectedCategoryId: string | null;
    setSelectedCategoryId: (id: string | null) => void;
    onRefreshImages: () => void;
    shotBundles: ShotBundle[];
    onGenerateScene: (sceneId: string, bundleId: string, outfitId: string | null) => void;
}

export const SceneLibrary: React.FC<SceneLibraryProps> = ({
    searchTerm, setSearchTerm, importJsonRef, handleImportJson, onAddScene,
    sceneUploadRef, handleUploadToScene, currentPage, setCurrentPage,
    filteredScenes, activeProfileId, genState,
    handleViewPrompt, setViewingSceneImages, setEditingScene,
    handleCloneScene, handleDeleteScene, handleTriggerSceneUpload,
    sceneCoverUploadRef, handleUploadSceneCover, handleTriggerSceneCoverUpload,
    onClearImageUrl, onToggleImageDisabled,
    ITEMS_PER_PAGE,
    onExportFilteredScenes,
    onGenerateAllScenes,
    sceneOutfits,
    imageCounts,
    sceneThumbnails,
    categories,
    selectedCategoryId,
    setSelectedCategoryId,
    onRefreshImages,
    shotBundles,
    onGenerateScene
}) => {

    const [showGenerateModal, setShowGenerateModal] = useState(false);
    const [generatingScene, setGeneratingScene] = useState<Scene | null>(null);
    const [showNoThumbnailOnly, setShowNoThumbnailOnly] = useState(false);
    const [sceneMenuOpen, setSceneMenuOpen] = useState<string | null>(null);
    const [selectedBundleId, setSelectedBundleId] = useState<string>('');
    const [selectedOutfitId, setSelectedOutfitId] = useState<string>('');

    // Filter scenes based on thumbnail availability
    const displayScenes = showNoThumbnailOnly
        ? filteredScenes.filter(scene => !sceneThumbnails?.[scene.id])
        : filteredScenes;

    const indexOfLastScene = currentPage * ITEMS_PER_PAGE;
    const indexOfFirstScene = indexOfLastScene - ITEMS_PER_PAGE;
    const currentScenes = displayScenes.slice(indexOfFirstScene, indexOfLastScene);
    const totalPages = Math.ceil(displayScenes.length / ITEMS_PER_PAGE);

    const handleOpenGenerateModal = (scene: Scene) => {
        setGeneratingScene(scene);
        setShowGenerateModal(true);
    };

    const handleConfirmGenerate = (bundleId: string, outfitId: string | null) => {
        if (!generatingScene) {
            return;
        }
        onGenerateScene(generatingScene.id, bundleId, outfitId);
        setShowGenerateModal(false);
        setGeneratingScene(null);
    };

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

                        {/* Category Filter */}
                        <div className="relative w-full md:w-48">
                            <select
                                value={selectedCategoryId || ""}
                                onChange={(e) => setSelectedCategoryId(e.target.value || null)}
                                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:border-teal-500 outline-none appearance-none cursor-pointer"
                            >
                                <option value="">All Categories</option>
                                {categories.map(cat => (
                                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                                ))}
                            </select>
                            <div className="absolute right-4 top-3.5 pointer-events-none text-gray-500">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                            </div>
                        </div>

                        <input type="file" ref={importJsonRef} className="hidden" accept=".json" onChange={handleImportJson} />
                        <button onClick={() => importJsonRef.current?.click()} className="bg-gray-800 hover:bg-gray-700 text-teal-400 border border-teal-500/30 px-4 py-3 rounded-xl font-bold transition-all" title="Import JSON">
                            <UploadIcon className="w-4 h-4" />
                        </button>

                        <button onClick={onExportFilteredScenes} className="bg-gray-800 hover:bg-gray-700 text-blue-400 border border-blue-500/30 px-4 py-3 rounded-xl font-bold transition-all" title={`Export ${filteredScenes.length} scenes`}>
                            <DownloadIcon className="w-4 h-4" />
                        </button>

                        <button onClick={onRefreshImages} className="bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white border border-gray-700 px-4 py-3 rounded-xl font-bold transition-all" title="Refresh images">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                        </button>

                        <button
                            onClick={() => setShowNoThumbnailOnly(!showNoThumbnailOnly)}
                            className={`px-4 py-3 rounded-xl font-bold transition-all border ${showNoThumbnailOnly
                                ? 'bg-teal-600 text-white border-teal-500'
                                : 'bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white border-gray-700'
                                }`}
                            title={showNoThumbnailOnly ? "Show all scenes" : "Show scenes without thumbnails"}
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                            </svg>
                        </button>

                        <button onClick={() => onGenerateAllScenes(displayScenes)} disabled={displayScenes.length === 0} className="bg-purple-600 hover:bg-purple-500 text-white px-4 py-3 rounded-xl font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed" title={`Generate all ${displayScenes.length} scenes`}>
                            <MagicIcon />
                        </button>

                        <button onClick={onAddScene} className="bg-teal-600 hover:bg-teal-500 text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-teal-500/20 transition-all">
                            + New Scene
                        </button>
                    </div>
                </div>
            </header >

            <input type="file" ref={sceneUploadRef} className="hidden" accept="image/*" onChange={handleUploadToScene} />

            {renderPagination()}

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-8 mb-10">
                {currentScenes.map(scene => {
                    const isGenerating = genState.currentSceneId === scene.id;
                    const isInQueue = genState.queue.some(q => q?.sceneSnapshot?.id === scene?.id && q?.profileSnapshot?.id === activeProfileId);
                    const imageCount = imageCounts[scene.id] || 0;
                    const outfitImage = sceneOutfits[scene.id];
                    const thumbnail = sceneThumbnails?.[scene.id];

                    return (
                        <div key={scene.id} className="bg-gray-800 rounded-3xl border border-gray-700 overflow-hidden hover:border-teal-500/50 transition-all group flex flex-col relative shadow-2xl">
                            <div className="h-64 bg-gray-900 relative overflow-hidden">
                                {thumbnail ? (
                                    <img
                                        src={getThumbnailUrl(thumbnail)}
                                        alt={scene.name}
                                        className="w-full h-full object-cover"
                                        onError={(e) => {
                                            e.currentTarget.src = thumbnail;
                                        }}
                                    />
                                ) : (
                                    <div className="w-full h-full flex flex-col items-center justify-center text-gray-700 bg-gray-900 opacity-40">
                                        <GalleryIcon className="w-12 h-12" />
                                    </div>
                                )}

                                {scene.image && (
                                    <div className={`absolute top-4 right-16 z-10 ${scene.image.isDisabled ? 'opacity-40 grayscale' : ''}`}>
                                        <div className={`${scene.image.isDisabled ? 'bg-gray-600/90' : 'bg-blue-600/90'} backdrop-blur-md p-1.5 rounded-xl border border-white/20 text-white`}>
                                            <ImageIcon className="w-3 h-3" />
                                        </div>
                                    </div>
                                )}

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
                            </div>

                            <div className="p-5 bg-gray-900/50 border-t border-gray-700 flex items-center gap-2">
                                <button title="Upload gallery manually" onClick={() => handleTriggerSceneUpload(scene.id)} className="p-2.5 bg-gray-800 hover:bg-teal-600/20 text-teal-400 rounded-xl transition-all border border-gray-700"><UploadIcon className="w-4 h-4" /></button>

                                <div className="relative">
                                    <button
                                        title={scene.image ? "Manage image" : "Upload image URL"}
                                        onClick={() => scene.image ? setSceneMenuOpen(sceneMenuOpen === scene.id ? null : scene.id) : handleTriggerSceneCoverUpload(scene.id)}
                                        className={`p-2.5 rounded-xl transition-all border ${scene.image
                                            ? (scene.image.isDisabled ? 'bg-gray-800 text-gray-400 border-gray-700' : 'bg-blue-900/30 text-blue-400 border-blue-500/30')
                                            : 'bg-gray-800 hover:bg-blue-600/20 text-blue-400 border-gray-700'}`}
                                    >
                                        {scene.image ? (scene.image.isDisabled ? <ImageIcon className="w-4 h-4 opacity-50" /> : <EditIcon className="w-4 h-4" />) : <ImageIcon className="w-4 h-4" />}
                                    </button>

                                    {sceneMenuOpen === scene.id && (
                                        <>
                                            <div className="fixed inset-0 z-[60]" onClick={() => setSceneMenuOpen(null)} />
                                            <div className="absolute bottom-full left-0 mb-2 w-32 bg-gray-800 border border-gray-700 rounded-xl shadow-2xl overflow-hidden z-[70] animate-in slide-in-from-bottom-2">
                                                <button
                                                    onClick={() => { onToggleImageDisabled(scene.id); setSceneMenuOpen(null); }}
                                                    className="w-full text-left px-4 py-2 hover:bg-gray-700 text-[10px] font-bold uppercase transition-colors flex items-center gap-2"
                                                >
                                                    <div className={`w-2 h-2 rounded-full ${scene.image?.isDisabled ? 'bg-green-500' : 'bg-yellow-500'}`} />
                                                    {scene.image?.isDisabled ? 'Enable' : 'Disable'}
                                                </button>
                                                <button
                                                    onClick={() => { onClearImageUrl(scene.id); setSceneMenuOpen(null); }}
                                                    className="w-full text-left px-4 py-2 hover:bg-red-950 text-red-400 text-[10px] font-bold uppercase transition-colors border-t border-gray-700 flex items-center gap-2"
                                                >
                                                    <TrashIcon className="w-3 h-3" />
                                                    Delete
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </div>

                                <button
                                    onClick={() => handleOpenGenerateModal(scene)}
                                    className="p-2.5 bg-purple-600/20 hover:bg-purple-600/40 text-purple-400 hover:text-purple-300 rounded-xl transition-all border border-purple-500/30"
                                    title="Generate this scene"
                                >
                                    <MagicIcon className="w-4 h-4" />
                                </button>

                            </div>
                        </div>
                    );
                })}
            </div>

            {renderPagination()}

            {/* Generate Modal */}
            {showGenerateModal && generatingScene && (
                <SceneGenerateModal
                    isOpen={showGenerateModal}
                    onClose={() => {
                        setShowGenerateModal(false);
                        setGeneratingScene(null);
                    }}
                    scene={generatingScene}
                    shotBundles={shotBundles}
                    onConfirmGenerateByScene={handleConfirmGenerate}
                    selectedBundleId={selectedBundleId}
                    setSelectedBundleId={setSelectedBundleId}
                    selectedOutfitId={selectedOutfitId}
                    setSelectedOutfitId={setSelectedOutfitId}
                />
            )}
        </div >
    );
};
