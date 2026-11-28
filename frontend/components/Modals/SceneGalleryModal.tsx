import React, { useState, useEffect } from 'react';
import { Scene, GeneratedImage } from '../../types';
import { persistenceService } from '../../services/persistenceService';
import { CloseIcon, GalleryIcon, DownloadIcon } from '../Shared/Icons';
import { ImagePreviewModal } from './ImagePreviewModal';

interface SceneGalleryModalProps {
    scene: Scene;
    activeProfileId: string;
    activeProfileName: string;
    onClose: () => void;
    onSelectImage: (image: any) => void;
    onDeleteImage: (url: string) => void;
    onDownloadZip: () => void;
    isDownloading: boolean;
}

export const SceneGalleryModal: React.FC<SceneGalleryModalProps> = ({ scene, activeProfileId, activeProfileName, onClose, onSelectImage, onDeleteImage, onDownloadZip, isDownloading }) => {
    const [images, setImages] = useState<GeneratedImage[]>([]);
    const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadImages = async () => {
            const imgs = await persistenceService.loadGeneratedImages(scene.id, activeProfileId);
            setImages(imgs);
            setLoading(false);
        };
        loadImages();
    }, [scene.id, activeProfileId]);

    if (loading) {
        return (
            <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex items-center justify-center">
                <div className="w-12 h-12 border-4 border-teal-500/20 border-t-teal-500 rounded-full animate-spin"></div>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-gray-800 border border-white/10 w-full max-w-5xl h-[80vh] rounded-[2.5rem] overflow-hidden shadow-2xl flex flex-col" onClick={e => e.stopPropagation()}>
                <div className="p-6 border-b border-white/5 flex justify-between items-center bg-gray-900/50">
                    <div>
                        <h3 className="text-xl font-bold text-white mb-1">{scene.name}</h3>
                        <p className="text-[10px] text-gray-400 uppercase tracking-widest">Gallery for {activeProfileName}</p>
                    </div>
                    <div className="flex gap-2">
                        {images.length > 0 && (
                            <button
                                onClick={onDownloadZip}
                                disabled={isDownloading}
                                className="flex items-center gap-2 bg-teal-600/20 hover:bg-teal-600 text-teal-400 hover:text-white px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all disabled:opacity-50"
                            >
                                {isDownloading ? <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" /> : <DownloadIcon className="w-4 h-4" />}
                                {isDownloading ? 'Zipping...' : 'Download ZIP'}
                            </button>
                        )}
                        <button onClick={onClose} className="text-gray-500 hover:text-white bg-white/5 p-2 rounded-xl"><CloseIcon className="w-6 h-6" /></button>
                    </div>
                </div>
                <div className="p-6 overflow-y-auto flex-1">
                    {images.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-gray-500">
                            <GalleryIcon className="w-16 h-16 mb-4 opacity-20" />
                            <p>Chưa có ảnh nào được tạo cho nhân vật này trong bối cảnh này.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                            {images.map((img, index) => (
                                <div key={img.id} className="aspect-[2/3] group relative rounded-xl overflow-hidden border border-gray-700 hover:border-teal-500 transition-all">
                                    <img
                                        src={img.url}
                                        onClick={() => setLightboxIndex(index)}
                                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110 cursor-pointer"
                                    />
                                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all pointer-events-none" />
                                    {img.shot_name && (
                                        <div className="absolute bottom-2 left-2 bg-black/60 backdrop-blur-md px-2 py-1 rounded text-[10px] font-bold text-white">
                                            {img.shot_name}
                                        </div>
                                    )}
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onDeleteImage(img.url);
                                        }}
                                        className="absolute top-2 right-2 p-2 bg-red-600/80 hover:bg-red-600 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-all transform scale-90 group-hover:scale-100 z-10"
                                        title="Delete Image"
                                    >
                                        <CloseIcon className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Image Preview Modal with Navigation */}
            {lightboxIndex !== null && images[lightboxIndex] && (
                <ImagePreviewModal
                    image={images[lightboxIndex]}
                    sceneName={scene.name}
                    onClose={() => setLightboxIndex(null)}
                    onSetIdentity={(url) => onSelectImage(images[lightboxIndex])}
                    onPrev={() => setLightboxIndex(prev => prev! > 0 ? prev! - 1 : images.length - 1)}
                    onNext={() => setLightboxIndex(prev => prev! < images.length - 1 ? prev! + 1 : 0)}
                    hasPrev={true}
                    hasNext={true}
                />
            )}
        </div>
    );
};
