import React from 'react';
import { CharacterProfile, GenerationState } from '../types';
import { AuthUser } from '../services/authService';
import { TrashIcon, ProfileIcon, SceneIcon, GalleryIcon, CameraIcon } from './Shared/Icons';

export type StudioTab = 'profile' | 'scenes' | 'outfits' | 'bundles' | 'workflows' | 'gallery' | 'analytics';

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (v: boolean) => void;
  profiles: CharacterProfile[];
  activeProfileId: string;
  setActiveProfileId: (id: string) => void;
  onDeleteProfile: () => void;
  onCloneProfile: () => void;
  activeTab: StudioTab;
  setActiveTab: (tab: StudioTab) => void;
  genState: GenerationState;
  onTogglePause: () => void;
  onClearQueue: () => void;
  onExportZip: () => void;
  isExporting: boolean;
  authEnabled: boolean;
  currentUser: AuthUser | null;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen, setIsOpen, profiles, activeProfileId, setActiveProfileId,
  onDeleteProfile, onCloneProfile, activeTab, setActiveTab,
  genState, onTogglePause, onClearQueue, onExportZip, isExporting,
  authEnabled, currentUser, onLogout
}) => {
  const navBtnClass = (tab: StudioTab) =>
    `flex items-center gap-3 p-2.5 rounded-xl transition-all ${activeTab === tab ? 'bg-teal-600 text-white shadow-lg' : 'hover:bg-gray-700 text-gray-400'}`;

  return (
    <aside className={`fixed inset-y-0 left-0 transform ${isOpen ? 'translate-x-0' : '-translate-x-full'} lg:relative lg:translate-x-0 transition duration-300 ease-in-out w-72 bg-gray-800 border-r border-gray-700 flex flex-col p-6 z-40 h-screen overflow-y-auto shadow-2xl lg:shadow-none`}>
      <div className="hidden lg:flex items-center gap-3 mb-6">
        <div className="w-10 h-10 bg-teal-500 text-gray-950 rounded-lg flex items-center justify-center font-black text-lg shadow-lg shadow-teal-500/20">
          XM
        </div>
        <div>
          <h1 className="text-lg font-bold tracking-tight">XModel <span className="text-teal-400">AI Studio</span></h1>
          <p className="text-[10px] text-gray-500 uppercase tracking-wider">v2.0 Open Source</p>
        </div>
      </div>

      <div className="mb-5 space-y-2">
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

      <nav className="flex flex-col gap-1.5 flex-1 pt-4 border-t border-gray-700">
        <button onClick={() => { setActiveTab('profile'); setIsOpen(false); }} className={navBtnClass('profile')}>
          <ProfileIcon />
          <div className="text-left">
            <div className="text-sm font-bold">Identity Profile</div>
            <div className="text-[10px] opacity-70">Actors &amp; Identity</div>
          </div>
        </button>
        <button onClick={() => { setActiveTab('scenes'); setIsOpen(false); }} className={navBtnClass('scenes')}>
          <SceneIcon />
          <div className="text-left">
            <div className="text-sm font-bold">Scene Library</div>
            <div className="text-[10px] opacity-70">Environments &amp; Prompts</div>
          </div>
        </button>
        <button onClick={() => { setActiveTab('outfits'); setIsOpen(false); }} className={navBtnClass('outfits')}>
          <span className="w-5 text-center text-base">👗</span>
          <div className="text-left">
            <div className="text-sm font-bold">Outfits &amp; Categories</div>
            <div className="text-[10px] opacity-70">Wardrobe &amp; Tags</div>
          </div>
        </button>
        <button onClick={() => { setActiveTab('bundles'); setIsOpen(false); }} className={navBtnClass('bundles')}>
          <CameraIcon className="w-5 h-5" />
          <div className="text-left">
            <div className="text-sm font-bold">Shot Bundles</div>
            <div className="text-[10px] opacity-70">Camera Angle Packs</div>
          </div>
        </button>
        <button onClick={() => { setActiveTab('workflows'); setIsOpen(false); }} className={navBtnClass('workflows')}>
          <span className="w-5 text-center text-base">🔀</span>
          <div className="text-left">
            <div className="text-sm font-bold">Workflow Studio</div>
            <div className="text-[10px] opacity-70">ReactFlow Pipelines</div>
          </div>
        </button>
        <button onClick={() => { setActiveTab('gallery'); setIsOpen(false); }} className={navBtnClass('gallery')}>
          <GalleryIcon />
          <div className="text-left">
            <div className="text-sm font-bold">Result Gallery</div>
            <div className="text-[10px] opacity-70">Generated Outputs</div>
          </div>
        </button>
        <button onClick={() => { setActiveTab('analytics'); setIsOpen(false); }} className={navBtnClass('analytics')}>
          <span className="w-5 text-center text-base">📊</span>
          <div className="text-left">
            <div className="text-sm font-bold">Queue &amp; Analytics</div>
            <div className="text-[10px] opacity-70">Worker Status &amp; Logs</div>
          </div>
        </button>
      </nav>

      {(genState.queue.length > 0 || genState.isGenerating) && (
        <div className="mt-4 p-3 bg-gray-900/50 border border-teal-500/30 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-teal-400 font-bold uppercase tracking-widest flex items-center gap-2">
              <div className={`w-1.5 h-1.5 rounded-full ${genState.isPaused ? 'bg-yellow-500' : 'bg-green-500 animate-pulse'}`}></div>
              {genState.isPaused ? 'Paused' : 'Queued'}
            </span>
            <span className="px-2 py-0.5 bg-teal-600/20 text-teal-400 rounded text-[10px] font-bold">{genState.queue.length} pending</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button onClick={onTogglePause} className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-[10px] font-bold uppercase transition-all ${genState.isPaused ? 'bg-green-600 text-white' : 'bg-yellow-600/20 text-yellow-500 border border-yellow-500/30'}`}>{genState.isPaused ? 'Resume' : 'Pause'}</button>
            <button onClick={onClearQueue} className="flex items-center justify-center gap-1.5 py-2 bg-red-600/10 text-red-500 border border-red-500/30 rounded-lg text-[10px] font-bold uppercase hover:bg-red-600 hover:text-white transition-all">Clear</button>
          </div>
        </div>
      )}

      <div className="mt-5 pt-4 border-t border-gray-700 space-y-2">
        <button onClick={onExportZip} disabled={isExporting} className="w-full flex items-center justify-center gap-2 p-2.5 bg-gray-900 hover:bg-teal-600/20 text-teal-400 border border-teal-500/30 rounded-xl text-xs font-black uppercase tracking-widest transition-all disabled:opacity-50">
          {isExporting ? <div className="w-4 h-4 border-2 border-teal-400/30 border-t-teal-400 rounded-full animate-spin"></div> : 'Export All (ZIP)'}
        </button>

        {authEnabled && currentUser && (
          <div className="flex items-center justify-between px-2 pt-2 text-xs text-gray-400">
            <span className="truncate">Signed in: <strong className="text-white">{currentUser.username}</strong></span>
            <button onClick={onLogout} className="text-red-400 hover:text-red-300 font-semibold">
              Sign out
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
