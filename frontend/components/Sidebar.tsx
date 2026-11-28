import React from 'react';
import { CharacterProfile, GenerationState } from '../types';
import { TrashIcon, ProfileIcon, SceneIcon, GalleryIcon, CameraIcon, ClockIcon } from './Shared/Icons';

import { persistenceService } from '../services/persistenceService';

interface SidebarProps {
    isOpen: boolean;
    setIsOpen: (v: boolean) => void;
    profiles: CharacterProfile[];
    activeProfileId: string;
    setActiveProfileId: (id: string) => void;
    onDeleteProfile: () => void;
    onCloneProfile: () => void;
    activeTab: string;
    setActiveTab: (tab: string) => void;
    genState: GenerationState;
    onTogglePause: () => void;
    onClearQueue: () => void;
    onExportZip: () => void;
    isExporting: boolean;
    trackingId?: string | null;
    trackingName?: string | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
    isOpen, setIsOpen, profiles, activeProfileId, setActiveProfileId,
    onDeleteProfile, onCloneProfile, activeTab, setActiveTab,
    genState, onTogglePause, onClearQueue, onExportZip, isExporting,
    trackingId, trackingName
}) => {
    const [latestActivity, setLatestActivity] = React.useState<{ status: string; shot_name: string; error_message?: string; time_done: string } | null>(null);

    React.useEffect(() => {
        const fetchActivity = async () => {
            if (!trackingId) return;
            try {
                const logs = await persistenceService.loadTrackingLogs(new Date());
                const myLogs = logs.filter((l: any) => l.tracking_id === trackingId).sort((a: any, b: any) => new Date(b.time_done).getTime() - new Date(a.time_done).getTime());
                if (myLogs.length > 0) {
                    setLatestActivity(myLogs[0]);
                }
            } catch (e) {
                console.error("Failed to load activity", e);
            }
        };
        fetchActivity();
        // Poll every 10s or when queue changes
        const interval = setInterval(fetchActivity, 10000);
        return () => clearInterval(interval);
    }, [trackingId, genState.queue.length]); // Refresh when queue items finish

    return (
        <aside className={`fixed inset-y-0 left-0 transform ${isOpen ? 'translate-x-0' : '-translate-x-full'} lg:relative lg:translate-x-0 transition duration-300 ease-in-out w-72 bg-gray-800 border-r border-gray-700 flex flex-col p-6 z-40 h-screen overflow-y-auto shadow-2xl lg:shadow-none`}>
            <div className="hidden lg:flex items-center gap-3 mb-8">
                <div className="w-10 h-10 bg-teal-500 rounded-lg flex items-center justify-center font-bold text-xl shadow-lg shadow-teal-500/20">
                    LT
                </div>
                <div className="flex-1">
                    <h1 className="text-xl font-bold tracking-tight">XModel <span className="text-teal-400">AI</span></h1>
                    {trackingId ? (
                        <div className="mt-0.5 flex flex-col">
                            <p className="text-[10px] text-gray-400 max-w-[150px] truncate" title={trackingName || trackingId}>
                                Hello, <span className="text-teal-300 font-bold">{trackingName || trackingId}</span>
                            </p>
                            {latestActivity && (
                                <div className="relative group mt-1">
                                    <p className={`text-[9px] font-bold truncate cursor-help ${latestActivity.status === 'failed' ? 'text-red-400' : 'text-gray-500'}`}>
                                        {latestActivity.status === 'failed' && <span className="mr-1">⚠</span>}
                                        {latestActivity.shot_name}
                                    </p>

                                    {/* Error Overlay */}
                                    {latestActivity.status === 'failed' && latestActivity.error_message && (
                                        <div className="absolute top-full left-0 mt-1 w-48 p-2 bg-red-900/90 text-red-100 text-[10px] rounded border border-red-500/50 shadow-xl opacity-0 group-hover:opacity-100 transition-opacity z-50 pointer-events-none">
                                            {latestActivity.error_message}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    ) : (
                        <p className="text-[10px] text-gray-500 uppercase tracking-tighter">Identity Management</p>
                    )}
                </div>
            </div>

            <div className="mb-6 space-y-2">
                <label className="text-[10px] text-gray-500 font-bold uppercase tracking-widest px-2">Active Profile</label>
                <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                        <select
                            value={activeProfileId}
                            onChange={(e) => setActiveProfileId(e.target.value)}
                            className="w-full bg-gray-900 border border-gray-700 text-gray-300 text-sm rounded-lg focus:ring-teal-500 focus:border-teal-500 block p-2.5 appearance-none"
                        >
                            {profiles.map(p => (
                                <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                        </select>
                        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-400">
                            <svg className="w-4 h-4 fill-current" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" /></svg>
                        </div>
                    </div>

                    <button
                        onClick={() => onDeleteProfile()}
                        className="p-2.5 bg-red-900/30 text-red-400 border border-red-500/30 rounded-lg hover:bg-red-900/50 transition-all"
                        title="Delete current profile"
                    >
                        <TrashIcon />
                    </button>
                </div>

                <button
                    onClick={onCloneProfile}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs text-gray-500 hover:text-white transition-colors border border-dashed border-gray-700 hover:border-gray-500 mt-2"
                >
                    + Clone Current Identity
                </button>
            </div>

            <nav className="flex flex-col gap-2 flex-1 pt-4 border-t border-gray-700">
                <button onClick={() => { setActiveTab('profile'); setIsOpen(false); }} className={`flex items-center gap-3 p-3 rounded-xl transition-all ${activeTab === 'profile' ? 'bg-teal-600 text-white shadow-lg' : 'hover:bg-gray-700 text-gray-400'}`}>
                    <ProfileIcon />
                    <div className="text-left">
                        <div className="text-sm font-bold">Identity Profile</div>
                        <div className="text-[10px] opacity-70">Sửa nhân vật</div>
                    </div>
                </button>
                <button onClick={() => { setActiveTab('scenes'); setIsOpen(false); }} className={`flex items-center gap-3 p-3 rounded-xl transition-all ${activeTab === 'scenes' ? 'bg-teal-600 text-white shadow-lg' : 'hover:bg-gray-700 text-gray-400'}`}>
                    <SceneIcon />
                    <div className="text-left">
                        <div className="text-sm font-bold">Scene Library</div>
                        <div className="text-[10px] opacity-70">Thư viện bối cảnh</div>
                    </div>
                </button>
                <button onClick={() => { setActiveTab('outfits'); setIsOpen(false); }} className={`flex items-center gap-3 p-3 rounded-xl transition-all ${activeTab === 'outfits' ? 'bg-teal-600 text-white shadow-lg' : 'hover:bg-gray-700 text-gray-400'}`}>
                    <div className="w-5 h-5 flex items-center justify-center">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
                            <path d="M15.75 2.25H21a.75.75 0 01.75.75v5.25a.75.75 0 01-1.5 0V4.81L8.03 17.03a.75.75 0 01-1.06-1.06L19.19 3.75h-3.44a.75.75 0 010-1.5zm-10.5 4.5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zM1.5 10.5a1.5 1.5 0 113 0 1.5 1.5 0 01-3 0zm10.5 0a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zm7.5-3a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zm-18 4.5a1.5 1.5 0 113 0 1.5 1.5 0 01-3 0zm10.5 0a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zm7.5 0a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zm-18 4.5a1.5 1.5 0 113 0 1.5 1.5 0 01-3 0zm10.5 0a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0z" />
                            <path fillRule="evenodd" d="M15.75 2.25H21a.75.75 0 01.75.75v5.25a.75.75 0 01-1.5 0V4.81L8.03 17.03a.75.75 0 01-1.06-1.06L19.19 3.75h-3.44a.75.75 0 010-1.5z" clipRule="evenodd" />
                            {/* Just use a tshirt icon or similar. Let's use a custom path for a hanging shirt */}
                            <path d="M5.566 4.545a.75.75 0 01.737-.545h11.394a.75.75 0 01.737.545l.915 3.66A2.25 2.25 0 0117.16 11h-1.503v10.125c0 .621-.504 1.125-1.125 1.125H9.468a1.125 1.125 0 01-1.125-1.125V11h-1.5a2.25 2.25 0 01-2.19-2.79l.914-3.665z" />
                        </svg>
                    </div>
                    <div className="text-left">
                        <div className="text-sm font-bold">Outfit Manager</div>
                        <div className="text-[10px] opacity-70">Quản lý trang phục</div>
                    </div>
                </button>
                <button onClick={() => { setActiveTab('gallery'); setIsOpen(false); }} className={`flex items-center gap-3 p-3 rounded-xl transition-all ${activeTab === 'gallery' ? 'bg-teal-600 text-white shadow-lg' : 'hover:bg-gray-700 text-gray-400'}`}>
                    <GalleryIcon />
                    <div className="text-left">
                        <div className="text-sm font-bold">Result Gallery</div>
                        <div className="text-[10px] opacity-70">Bộ sưu tập</div>
                    </div>
                </button>
                <button onClick={() => { setActiveTab('bundles'); setIsOpen(false); }} className={`flex items-center gap-3 p-3 rounded-xl transition-all ${activeTab === 'bundles' ? 'bg-teal-600 text-white shadow-lg' : 'hover:bg-gray-700 text-gray-400'}`}>
                    <CameraIcon className="w-5 h-5" />
                    <div className="text-left">
                        <div className="text-sm font-bold">Global Shots</div>
                        <div className="text-[10px] opacity-70">Quản lý góc máy</div>
                    </div>
                </button>
                <button onClick={() => { setActiveTab('shots'); setIsOpen(false); }} className={`flex items-center gap-3 p-3 rounded-xl transition-all ${activeTab === 'shots' ? 'bg-teal-600 text-white shadow-lg' : 'hover:bg-gray-700 text-gray-400'}`}>
                    <div className="w-5 h-5 flex items-center justify-center">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zM3.75 12h.007v.008H3.75V12zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm-.375 5.25h.007v.008H3.75v-.008zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                        </svg>
                    </div>
                    <div className="text-left">
                        <div className="text-sm font-bold">Individual Shots</div>
                        <div className="text-[10px] opacity-70">Quản lý shots</div>
                    </div>
                </button>
                <button onClick={() => { setActiveTab('workflow'); setIsOpen(false); }} className={`flex items-center gap-3 p-3 rounded-xl transition-all ${activeTab === 'workflow' ? 'bg-teal-600 text-white shadow-lg' : 'hover:bg-gray-700 text-gray-400'}`}>
                    <div className="w-5 h-5 flex items-center justify-center">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
                        </svg>
                    </div>
                    <div className="text-left">
                        <div className="text-sm font-bold">Workflow</div>
                        <div className="text-[10px] opacity-70">Node Editor</div>
                    </div>
                </button>
                <button onClick={() => { setActiveTab('categories'); setIsOpen(false); }} className={`flex items-center gap-3 p-3 rounded-xl transition-all ${activeTab === 'categories' ? 'bg-teal-600 text-white shadow-lg' : 'hover:bg-gray-700 text-gray-400'}`}>
                    <div className="w-5 h-5 flex items-center justify-center">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
                        </svg>
                    </div>
                    <div className="text-left">
                        <div className="text-sm font-bold">Categories</div>
                        <div className="text-[10px] opacity-70">Quản lý danh mục</div>
                    </div>
                </button>
                <button onClick={() => { setActiveTab('settings'); setIsOpen(false); }} className={`flex items-center gap-3 p-3 rounded-xl transition-all ${activeTab === 'settings' ? 'bg-teal-600 text-white shadow-lg' : 'hover:bg-gray-700 text-gray-400'}`}>
                    <div className="w-5 h-5 flex items-center justify-center">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                    </div>
                    <div className="text-left">
                        <div className="text-sm font-bold">Settings</div>
                        <div className="text-[10px] opacity-70">Cài đặt</div>
                    </div>
                </button>
            </nav>

            {(genState.queue.length > 0 || genState.isGenerating) && (
                <div className="mt-4 p-3 bg-gray-900/50 border border-teal-500/30 rounded-xl space-y-3">
                    <div className="flex items-center justify-between">
                        <span className="text-[10px] text-teal-400 font-bold uppercase tracking-widest flex items-center gap-2">
                            <div className={`w-1.5 h-1.5 rounded-full ${genState.isPaused ? 'bg-yellow-500' : 'bg-green-500 animate-pulse'}`}></div>
                            {genState.isPaused ? 'Paused' : 'Processing'}
                        </span>
                        <span className="px-2 py-0.5 bg-teal-600/20 text-teal-400 rounded text-[10px] font-bold">{genState.queue.length} pending</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                        <button onClick={onTogglePause} className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-[10px] font-bold uppercase transition-all ${genState.isPaused ? 'bg-green-600 text-white' : 'bg-yellow-600/20 text-yellow-500 border border-yellow-500/30'}`}>{genState.isPaused ? 'Resume' : 'Pause'}</button>
                        <button onClick={onClearQueue} className="flex items-center justify-center gap-1.5 py-2 bg-red-600/10 text-red-500 border border-red-500/30 rounded-lg text-[10px] font-bold uppercase hover:bg-red-600 hover:text-white transition-all">Clear</button>
                    </div>
                </div>
            )}

            <div className="mt-6 pt-6 border-t border-gray-700 space-y-2">
                <button onClick={onExportZip} disabled={isExporting} className="w-full flex items-center justify-center gap-2 p-3 bg-gray-900 hover:bg-teal-600/20 text-teal-400 border border-teal-500/30 rounded-xl text-xs font-black uppercase tracking-widest transition-all disabled:opacity-50">
                    {isExporting ? <div className="w-4 h-4 border-2 border-teal-400/30 border-t-teal-400 rounded-full animate-spin"></div> : 'Export All (ZIP)'}
                </button>
            </div>
        </aside>
    );
};
