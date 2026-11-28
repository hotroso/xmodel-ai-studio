import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Scene, GeneratedImage } from '../types';
import { persistenceService } from '../services/persistenceService';
import { ImagePreviewModal } from './Modals/ImagePreviewModal';

import { LIMIT_PER_PAGE } from '../config';

interface GalleryViewProps {
    scenes: Scene[];
    activeProfileId: string;
    activeProfileName: string;
    onSelectImage: (image: GeneratedImage) => void;
}

// const ITEMS_PER_PAGE = 20; // Removed, using config


const getThumbnailUrl = (originalUrl: string): string => {
    return originalUrl.replace(/(\.\w+)$/, '_thumb$1');
};

export const GalleryView: React.FC<GalleryViewProps> = ({ scenes, activeProfileId, activeProfileName, onSelectImage }) => {
    const [allImages, setAllImages] = useState<GeneratedImage[]>([]);
    // const [displayedImages, setDisplayedImages] = useState<GeneratedImage[]>([]); // No longer needed, allImages is displayed
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [page, setPage] = useState(1);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [isSelectionMode, setIsSelectionMode] = useState(false);
    const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

    const observerRef = useRef<IntersectionObserver | null>(null);
    const loadMoreRef = useRef<HTMLDivElement>(null);

    const loadImages = async (reset = false) => {
        if (loadingMore) return;

        try {
            if (reset) {
                setLoading(true);
                setPage(1);
                setAllImages([]);
            } else {
                setLoadingMore(true);
            }

            const currentPage = reset ? 1 : page;
            const { data, total } = await persistenceService.loadProfileGeneratedImagesPaginated(activeProfileId, currentPage, LIMIT_PER_PAGE);

            setAllImages(prev => reset ? data : [...prev, ...data]);
            setHasMore(data.length === LIMIT_PER_PAGE); // Simple check: if we got full page, assume more
            setPage(prev => prev + 1);
        } catch (error) {
            console.error("Failed to load images", error);
        } finally {
            setLoading(false);
            setLoadingMore(false);
        }
    };

    useEffect(() => {
        loadImages(true);
    }, [activeProfileId]);

    const loadMore = useCallback(() => {
        if (loadingMore || !hasMore || loading) return;
        loadImages(false);
    }, [loadingMore, hasMore, loading, page, activeProfileId]);

    useEffect(() => {
        if (!loadMoreRef.current) return;

        observerRef.current = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting) {
                    loadMore();
                }
            },
            { threshold: 0.1 }
        );

        observerRef.current.observe(loadMoreRef.current);

        return () => {
            if (observerRef.current) {
                observerRef.current.disconnect();
            }
        };
    }, [loadMore]);



    const toggleSelection = (id: string) => {
        setSelectedIds(prev => {
            const newSet = new Set(prev);
            if (newSet.has(id)) newSet.delete(id);
            else newSet.add(id);
            return newSet;
        });
    };

    const selectAll = () => {
        // Select only currently loaded images to avoid confusion
        setSelectedIds(new Set(allImages.map(img => img.id)));
    };

    const clearSelection = () => {
        setSelectedIds(new Set());
        setIsSelectionMode(false);
    };

    const handleBulkDelete = async () => {
        if (selectedIds.size === 0) return;
        if (!confirm(`Delete ${selectedIds.size} images?`)) return;

        for (const id of selectedIds) {
            await persistenceService.deleteGeneratedImage(id);
        }

        setAllImages(prev => prev.filter(img => !selectedIds.has(img.id)));
        // setDisplayedImages(prev => prev.filter(img => !selectedIds.has(img.id))); // Removed
        clearSelection();
    };

    const handleBulkDownload = async () => {
        if (selectedIds.size === 0) return;

        const selectedImages = allImages.filter(img => selectedIds.has(img.id));

        for (const img of selectedImages) {
            const scene = scenes.find(s => s.id === img.scene_id);
            const sceneName = scene?.name || 'Unknown';
            const link = document.createElement('a');
            link.href = img.imgBB || img.url;
            link.download = `${sceneName}_${img.id}.jpg`;
            link.click();
            await new Promise(resolve => setTimeout(resolve, 100));
        }
    };

    if (loading) {
        return (
            <div className="animate-in fade-in duration-500 pb-20">
                <header className="mb-10">
                    <h2 className="text-2xl lg:text-3xl font-bold mb-2">Production Gallery</h2>
                    <p className="text-gray-400 text-sm">For: <span className="text-teal-400 font-bold">{activeProfileName}</span></p>
                </header>
                <div className="flex items-center justify-center h-64">
                    <div className="w-8 h-8 border-4 border-teal-500/20 border-t-teal-500 rounded-full animate-spin"></div>
                </div>
            </div>
        );
    }

    return (
        <div className="animate-in fade-in duration-500 pb-20">
            <header className="mb-10 flex justify-between items-end">
                <div>
                    <h2 className="text-2xl lg:text-3xl font-bold mb-2">Production Gallery</h2>
                    <p className="text-gray-400 text-sm">
                        For: <span className="text-teal-400 font-bold">{activeProfileName}</span> •
                        <span className="text-gray-500">{allImages.length}</span>
                        {hasMore && <span className="text-gray-600">+</span>} images
                        {selectedIds.size > 0 && <span className="text-teal-400 ml-2">• {selectedIds.size} selected</span>}
                    </p>
                </div>
                <div className="flex gap-2">
                    {isSelectionMode ? (
                        <>
                            <button onClick={selectAll} className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-3 rounded-xl font-bold border border-gray-700 transition-all text-sm">Select All</button>
                            <button onClick={handleBulkDownload} disabled={selectedIds.size === 0} className="bg-teal-600 hover:bg-teal-500 text-white px-4 py-3 rounded-xl font-bold transition-all text-sm disabled:opacity-50">Download ({selectedIds.size})</button>
                            <button onClick={handleBulkDelete} disabled={selectedIds.size === 0} className="bg-red-600 hover:bg-red-500 text-white px-4 py-3 rounded-xl font-bold transition-all text-sm disabled:opacity-50">Delete ({selectedIds.size})</button>
                            <button onClick={clearSelection} className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-3 rounded-xl font-bold border border-gray-700 transition-all text-sm">Cancel</button>
                        </>
                    ) : (
                        <>
                            <button onClick={() => setIsSelectionMode(true)} className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-3 rounded-xl font-bold border border-gray-700 transition-all text-sm">Select</button>
                            <button
                                onClick={() => loadImages(true)}
                                className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-3 rounded-xl font-bold border border-gray-700 transition-all flex items-center gap-2"
                                title="Refresh"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                            </button>
                        </>
                    )}
                </div>
            </header>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                {allImages.map((img, index) => {
                    const scene = scenes.find(s => s.id === img.scene_id);
                    const sceneName = scene?.name || 'Unknown Scene';
                    const createdDate = new Date(img.created_at).toLocaleDateString('vi-VN');
                    const isSelected = selectedIds.has(img.id);

                    return (
                        <div
                            key={img.id}
                            onClick={() => {
                                if (isSelectionMode) {
                                    toggleSelection(img.id);
                                } else {
                                    setLightboxIndex(index);
                                }
                            }} className={`relative group rounded-3xl overflow-hidden shadow-2xl border cursor-pointer aspect-[2/3] transition-all ${isSelected ? 'border-teal-500 ring-4 ring-teal-500/50' : 'border-gray-800'
                                }`}
                        >
                            {isSelectionMode && (
                                <div className="absolute top-2 right-2 z-10">
                                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${isSelected ? 'bg-teal-500 border-teal-500' : 'bg-gray-900/80 border-gray-400'
                                        }`}>
                                        {isSelected && <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>}
                                    </div>
                                </div>
                            )}
                            <img id={img.id}
                                src={getThumbnailUrl(img.imgBB || img.url)}
                                alt={sceneName}
                                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                                loading="lazy"
                                onError={(e) => {
                                    // Fallback to original if thumbnail doesn't exist
                                    e.currentTarget.src = img.imgBB || img.url;
                                }}
                            />
                            <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                                <p className="text-white text-xs font-bold truncate">{sceneName}</p>
                                {img.shot_name && <p className="text-teal-400 text-[10px] truncate">{img.shot_name}</p>}
                                <p className="text-gray-300 text-[9px] mt-1">{createdDate}</p>
                            </div>
                        </div>
                    );
                })}
            </div>

            {
                hasMore && (
                    <div ref={loadMoreRef} className="flex items-center justify-center mt-10 h-20">
                        {loadingMore ? (
                            <div className="w-6 h-6 border-2 border-teal-500/20 border-t-teal-500 rounded-full animate-spin"></div>
                        ) : (
                            <div className="text-gray-500 text-sm">Scroll to load more...</div>
                        )}
                    </div>
                )
            }
            {/* Image Preview Modal with Navigation */}
            {lightboxIndex !== null && allImages[lightboxIndex] && (
                <ImagePreviewModal
                    image={allImages[lightboxIndex]}
                    sceneName={scenes.find(s => s.id === allImages[lightboxIndex].scene_id)?.name || 'Unknown Scene'}
                    onClose={() => setLightboxIndex(null)}
                    onSetIdentity={(url) => onSelectImage(allImages[lightboxIndex])}
                    onPrev={() => setLightboxIndex(prev => prev! > 0 ? prev! - 1 : allImages.length - 1)}
                    onNext={() => setLightboxIndex(prev => prev! < allImages.length - 1 ? prev! + 1 : 0)}
                    hasPrev={true}
                    hasNext={true}
                />
            )}
        </div>
    );
};