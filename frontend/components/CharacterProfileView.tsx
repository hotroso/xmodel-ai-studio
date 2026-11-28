import React from 'react';
import { CharacterProfile } from '../types';
import { Section, InputGroup } from './Shared/UIComponents';
import { EditIcon, FaceIcon, MagicIcon, GalleryIcon, PromptIcon } from './Shared/Icons';

interface CharacterProfileViewProps {
    activeProfile: CharacterProfile;
    updateActiveProfile: (p: CharacterProfile) => void;
    importProfileRef: React.RefObject<HTMLInputElement | null>;
    handleImportProfile: (e: React.ChangeEvent<HTMLInputElement>) => void;
    handleExportProfile: () => void;
    fileInputRef: React.RefObject<HTMLInputElement | null>;
    handleUploadImage: (e: React.ChangeEvent<HTMLInputElement>) => void;
    handleGenerateIdentity: () => void;
    isGeneratingIdentity: boolean;
}

export const CharacterProfileView: React.FC<CharacterProfileViewProps> = ({
    activeProfile, updateActiveProfile,
    importProfileRef, handleImportProfile, handleExportProfile,
    fileInputRef, handleUploadImage,
    handleGenerateIdentity, isGeneratingIdentity
}) => {
    return (
        <div className="max-w-4xl space-y-8 animate-in fade-in duration-500 pb-20">
            <header className="flex flex-col md:flex-row md:justify-between md:items-end border-b border-gray-800 pb-6 gap-4">
                <div>
                    <h2 className="text-2xl lg:text-3xl font-bold mb-2">Character Identity: <span className="text-teal-400">{activeProfile.name}</span></h2>
                    <p className="text-gray-400 text-sm">Modify attributes or import/export a profile from JSON.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <input type="file" ref={importProfileRef} className="hidden" accept=".json" onChange={handleImportProfile} />
                    <button onClick={handleExportProfile} className="bg-gray-800 hover:bg-gray-700 text-teal-400 border border-teal-500/30 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all" title="Xuất nhân vật này ra JSON">Export JSON</button>
                    <button onClick={() => importProfileRef.current?.click()} className="bg-gray-800 hover:bg-gray-700 text-teal-400 border border-teal-500/30 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all" title="Nhập nhân vật từ file JSON">Import JSON</button>
                    <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleUploadImage} />

                    <button
                        onClick={handleGenerateIdentity}
                        disabled={isGeneratingIdentity}
                        className="bg-teal-600 hover:bg-teal-500 text-white px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all flex items-center gap-2 shadow-lg shadow-teal-500/20 disabled:opacity-50"
                        title="Tạo ảnh định dạng mới nhất từ Profile"
                    >
                        {isGeneratingIdentity ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : <MagicIcon />}
                        {isGeneratingIdentity ? 'Generating...' : 'Generate Identity'}
                    </button>

                    <button onClick={() => fileInputRef.current?.click()} className="bg-gray-800 hover:bg-gray-700 text-teal-400 border border-teal-500/30 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all" title="Tải ảnh gốc làm nhân diện tham chiếu">Upload Image</button>
                </div>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Section title="Identity Info" vi="Thông tin định danh" icon={<EditIcon className="w-6 h-6 text-teal-400" />}>
                    <div className="space-y-4">
                        <InputGroup label="Profile Name" vi="Tên Profile" value={activeProfile.name} onChange={v => updateActiveProfile({ ...activeProfile, name: v })} />
                        <InputGroup label="Age" vi="Tuổi" value={activeProfile.age} onChange={v => updateActiveProfile({ ...activeProfile, age: v })} />
                        <InputGroup label="Ethnicity" vi="Sắc tộc" value={activeProfile.ethnicity} onChange={v => updateActiveProfile({ ...activeProfile, ethnicity: v })} />
                    </div>
                </Section>

                <Section title="Facial Identity" vi="Nhân diện khuôn mặt" icon={<FaceIcon />}>
                    <div className="space-y-4">
                        <InputGroup label="Shape" vi="Hình dáng khuôn mặt" value={activeProfile.face.shape} onChange={v => updateActiveProfile({ ...activeProfile, face: { ...activeProfile.face, shape: v } })} />
                        <InputGroup label="Eyes" vi="Đôi mắt" value={activeProfile.face.eyes} onChange={v => updateActiveProfile({ ...activeProfile, face: { ...activeProfile.face, eyes: v } })} />
                        <InputGroup label="Skin" vi="Màu da" value={activeProfile.face.skin} onChange={v => updateActiveProfile({ ...activeProfile, face: { ...activeProfile.face, skin: v } })} />
                    </div>
                </Section>

                <Section title="Body & Physique" vi="Vóc dáng & Thể hình" icon={<MagicIcon />}>
                    <div className="space-y-4">
                        <InputGroup label="Body Type" vi="Dáng người" value={activeProfile.body.type} onChange={v => updateActiveProfile({ ...activeProfile, body: { ...activeProfile.body, type: v } })} />
                        <InputGroup label="Build & Details" vi="Cơ bắp & Chi tiết" value={activeProfile.body.build} onChange={v => updateActiveProfile({ ...activeProfile, body: { ...activeProfile.body, build: v } })} />
                    </div>
                </Section>

                <Section title="Hometown & Background" vi="Quê quán & Tiểu sử" icon={<GalleryIcon />}>
                    <div className="space-y-4">
                        <InputGroup label="Hometown" vi="Quê quán" value={activeProfile.background.hometown} onChange={v => updateActiveProfile({ ...activeProfile, background: { ...activeProfile.background, hometown: v } })} />
                        <InputGroup label="Occupation" vi="Nghề nghiệp" value={activeProfile.background.occupation} onChange={v => updateActiveProfile({ ...activeProfile, background: { ...activeProfile.background, occupation: v } })} />
                    </div>
                </Section>
            </div>

            <div className="bg-gray-800 p-6 rounded-3xl border border-gray-700 shadow-xl">
                <div className="flex items-center gap-2 mb-4">
                    <PromptIcon />
                    <h3 className="font-bold text-lg">Identity Lockdown Prompt</h3>
                </div>
                <textarea value={activeProfile.core_identity_prompt} onChange={(e) => updateActiveProfile({ ...activeProfile, core_identity_prompt: e.target.value })} className="w-full bg-gray-900 border border-gray-700 rounded-2xl p-6 text-sm text-gray-300 h-64 focus:ring-2 focus:ring-teal-500 outline-none leading-relaxed font-mono resize-none" />
            </div>

            {activeProfile.referenceImage && (
                <div className="p-8 bg-gray-900/50 border border-teal-500/30 rounded-[2.5rem] flex flex-col items-center">
                    <h3 className="text-xl font-bold text-teal-400 mb-6 uppercase tracking-widest">Active Identity Reference</h3>
                    <div className="relative group">
                        <img src={activeProfile.referenceImage} alt="Reference" className="w-full max-w-sm rounded-3xl shadow-2xl border border-teal-500/20" />
                        <button onClick={() => updateActiveProfile({ ...activeProfile, referenceImage: null })} className="absolute top-4 right-4 bg-red-600/80 hover:bg-red-600 p-2 rounded-xl text-white transition-all shadow-lg backdrop-blur-md">Unlock Identity</button>
                    </div>
                    <p className="mt-6 text-gray-500 text-xs italic">Ảnh này đang được dùng để cố định nhân diện cho mọi bối cảnh tiếp theo.</p>
                </div>
            )}
        </div>
    );
};
