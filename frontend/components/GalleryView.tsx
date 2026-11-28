import React, { useState, useEffect } from 'react';
import { Scene, GeneratedImage } from '../types';
import { persistenceService } from '../services/persistenceService';

interface GalleryViewProps {
    scenes: Scene[];
    activeProfileId: string;
    activeProfileName: string;
    onSelectImage: (url: string, sceneName: string) => void;
}

export const GalleryView: React.FC<GalleryViewProps> = ({ scenes, activeProfileId, activeProfileName, onSelectImage }) => {
    const [images, setImages] = useState<GeneratedImage[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadImages = async () => {
            setLoading(true);
            const allImages = await persistenceService.loadAllGeneratedImages();
            const filtered = allImages.filter(img => img.profile_id === activeProfileId);
            setImages(filtered);
            setLoading(false);
        };
        loadImages();
    }, [activeProfileId]);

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
            <header className="mb-10">
                <h2 className="text-2xl lg:text-3xl font-bold mb-2">Production Gallery</h2>
                <p className="text-gray-400 text-sm">For: <span className="text-teal-400 font-bold">{activeProfileName}</span> • <span className="text-gray-500">{images.length} images</span></p>
            </header>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                {images.map((img) => {
                    const scene = scenes.find(s => s.id === img.scene_id);
                    const sceneName = scene?.name || 'Unknown Scene';
                    return (
                        <div key={img.id} onClick={() => onSelectImage(img.url, sceneName)} className="relative group rounded-3xl overflow-hidden shadow-2xl border border-gray-800 cursor-zoom-in aspect-[2/3]">
                            <img src={img.url} alt={sceneName} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                            <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                                <p className="text-white text-xs font-bold truncate">{sceneName}</p>
                                {img.shot_name && <p className="text-teal-400 text-[10px] truncate">{img.shot_name}</p>}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};