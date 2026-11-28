import React, { useState, useRef, useEffect } from 'react';
import { Category, Outfit, Scene, WorkflowConfig } from './types';
import { INITIAL_CHARACTER, INITIAL_SCENES, INITIAL_SHOT_BUNDLES } from './constants';
import { geminiService } from './services/geminiService';
import { persistenceService } from './services/persistenceService';
import { storageService } from './services/storageService';
import { authService, AuthUser } from './services/authService';

// Hooks
import { useToast } from './hooks/useToast';
import { useProfiles } from './hooks/useProfiles';
import { useScenes } from './hooks/useScenes';
import { useQueue } from './hooks/useQueue';
import { useGeneratedImages } from './hooks/useGeneratedImages';

// Utils
import { fileHandlers } from './utils/fileHandlers';

// Components
import { LoginGate } from './components/LoginGate';
import { Sidebar, StudioTab } from './components/Sidebar';
import { CharacterProfileView } from './components/CharacterProfileView';
import { SceneLibrary } from './components/SceneLibrary';
import { GalleryView } from './components/GalleryView';
import { ShotBundleManager } from './components/ShotBundleManager';
import { OutfitCategoryManager } from './components/OutfitCategoryManager';
import { WorkflowBuilderView } from './components/WorkflowBuilderView';
import { AnalyticsView } from './components/AnalyticsView';
import { ViewPromptModal } from './components/Modals/ViewPromptModal';
import { ImagePreviewModal } from './components/Modals/ImagePreviewModal';
import { SceneGalleryModal } from './components/Modals/SceneGalleryModal';
import { SceneEditorModal } from './components/Modals/SceneEditorModal';
import { ConfirmModal } from './components/Modals/ConfirmModal';
import { Toast } from './components/Shared/Toast';
import { MenuIcon, CloseIcon, ErrorIcon } from './components/Shared/Icons';

export default function App() {
  // Auth state (v2.0 JWT Auth)
  const [authReady, setAuthReady] = useState(false);
  const [authEnabled, setAuthEnabled] = useState(true);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  const [userName, setUserName] = useState<string>("Studio Creator");
  const [shotBundles, setShotBundles] = useState(INITIAL_SHOT_BUNDLES);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowConfig[]>([]);

  const [activeTab, setActiveTab] = useState<StudioTab>('profile');
  const [isLoading, setIsLoading] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [isGeneratingIdentity, setIsGeneratingIdentity] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [sceneExportingId, setSceneExportingId] = useState<string | null>(null);
  const ITEMS_PER_PAGE = 12;

  const { toasts, addToast, removeToast } = useToast();
  const { scenes, setScenes, sceneOutfits, setSceneOutfits, searchTerm, setSearchTerm, filteredScenes, saveScene, deleteScene, cloneScene } = useScenes();
  const { profiles, setProfiles, activeProfileId, setActiveProfileId, activeProfile, updateActiveProfile, cloneProfile, deleteProfile } = useProfiles(isLoading || !authReady || (authEnabled && !currentUser));
  const { genState, setGenState, addToQueue, enqueueShots, togglePause, clearQueue, refreshQueue } = useQueue(scenes, setScenes, profiles, activeProfileId, updateActiveProfile, userName, sceneOutfits);
  const { imageCounts } = useGeneratedImages(activeProfileId);

  const [confirmModal, setConfirmModal] = useState<{ isOpen: boolean; title: string; message: string; onConfirm: () => void; isDanger?: boolean; confirmText?: string; } | null>(null);
  const [viewingPrompt, setViewingPrompt] = useState<{ title: string; text: string } | null>(null);
  const [editingScene, setEditingScene] = useState<Scene | null>(null);
  const [isAddingScene, setIsAddingScene] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{ url: string; sceneName: string } | null>(null);
  const [viewingSceneImages, setViewingSceneImages] = useState<Scene | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const importJsonRef = useRef<HTMLInputElement>(null);
  const importProfileRef = useRef<HTMLInputElement>(null);
  const sceneUploadRef = useRef<HTMLInputElement>(null);
  const outfitUploadRef = useRef<HTMLInputElement>(null);
  const [uploadTargetSceneId, setUploadTargetSceneId] = useState<string | null>(null);
  const [outfitTargetSceneId, setOutfitTargetSceneId] = useState<string | null>(null);

  useEffect(() => { setCurrentPage(1); }, [searchTerm, activeProfileId, activeTab]);

  // Check backend auth config & existing JWT session
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const cfg = await authService.getConfig();
        setAuthEnabled(cfg.authEnabled);
        if (!cfg.authEnabled) {
          setCurrentUser({ username: 'local', role: 'admin', authType: 'disabled' });
        } else {
          const user = await authService.verifySession();
          setCurrentUser(user);
        }
      } catch {
        setAuthEnabled(true);
        setCurrentUser(null);
      } finally {
        setAuthReady(true);
      }
    };
    checkAuth();

    const onUnauthorized = () => setCurrentUser(null);
    window.addEventListener('xmodel:unauthorized', onUnauthorized);
    return () => window.removeEventListener('xmodel:unauthorized', onUnauthorized);
  }, []);

  const showConfirm = (options: any) => setConfirmModal({ ...options, isOpen: true });
  const closeConfirm = () => setConfirmModal(null);

  // Initialize studio data once authenticated
  useEffect(() => {
    if (!authReady || (authEnabled && !currentUser)) return;

    const initData = async () => {
      setIsLoading(true);
      try {
        const [
          savedName,
          savedProfiles,
          savedScenes,
          savedShotBundles,
          savedOutfits,
          savedCategories,
          savedWorkflows,
          savedQueue,
          savedPaused,
        ] = await Promise.all([
          persistenceService.getSetting("user_name"),
          persistenceService.loadProfiles(),
          persistenceService.loadScenes(),
          persistenceService.loadShotBundles(),
          persistenceService.loadOutfits(),
          persistenceService.loadCategories(),
          persistenceService.loadWorkflows(),
          persistenceService.loadQueue(),
          persistenceService.loadQueuePaused(),
        ]);

        if (savedName) setUserName(savedName);
        setOutfits(savedOutfits);
        setCategories(savedCategories);
        setWorkflows(savedWorkflows);

        if (savedProfiles.length > 0) {
          setProfiles(savedProfiles);
          const lastActiveId = await persistenceService.loadLastActiveProfileId();
          setActiveProfileId(lastActiveId && savedProfiles.some(p => p.id === lastActiveId) ? lastActiveId : savedProfiles[0].id);
        } else {
          setProfiles([INITIAL_CHARACTER]);
          setActiveProfileId(INITIAL_CHARACTER.id);
          await persistenceService.saveProfile(INITIAL_CHARACTER);
        }

        if (savedScenes) {
          setScenes(savedScenes);
          const sOutfits = await persistenceService.loadAllSceneOutfits();
          setSceneOutfits(sOutfits);
        } else {
          setScenes(INITIAL_SCENES);
          for (const s of INITIAL_SCENES) await persistenceService.saveScene(s);
        }

        if (savedShotBundles && savedShotBundles.length > 0) {
          setShotBundles(savedShotBundles);
        } else {
          setShotBundles(INITIAL_SHOT_BUNDLES);
          await persistenceService.saveShotBundles(INITIAL_SHOT_BUNDLES);
        }

        if (savedQueue) {
          setGenState(prev => ({ ...prev, queue: savedQueue, isPaused: savedPaused }));
        }
      } catch {
        addToast("Failed to load studio data", 'error');
      } finally {
        setIsLoading(false);
      }
    };
    initData();
  }, [authReady, authEnabled, currentUser]);

  const handleLogout = () => {
    authService.clearSession();
    setCurrentUser(null);
  };

  const handleGenerateIdentity = async () => {
    if (isGeneratingIdentity) return;
    setIsGeneratingIdentity(true);
    setGenState(prev => ({ ...prev, error: null }));
    try {
      const identityScene: Scene = { id: "temp_identity", name: "Calibration", action: "looking directly at camera", setting: "studio background" };
      const imageUrl = await geminiService.generateImage({ character: activeProfile, scene: identityScene, creatorName: userName });
      const publicUrl = await storageService.uploadImage(imageUrl, `identity/${activeProfile.id}`);
      updateActiveProfile({ ...activeProfile, referenceImage: publicUrl });
      setSelectedImage({ url: imageUrl, sceneName: "Identity Preview" });
      addToast("Generated identity image", 'success');
    } catch (err: any) {
      addToast(`Error: ${err.message}`, 'error');
    } finally {
      setIsGeneratingIdentity(false);
    }
  };

  const handleImportProfile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    fileHandlers.importProfile(file, (newProfile) => {
      setProfiles(prev => {
        const exists = prev.find(p => p.id === newProfile.id);
        return exists ? prev.map(p => p.id === newProfile.id ? newProfile : p) : [...prev, newProfile];
      });
      setActiveProfileId(newProfile.id);
      addToast("Imported profile", 'success');
    }, () => addToast("Invalid JSON", 'error'));
    e.target.value = "";
  };

  const handleDeleteProfile = () => {
    if (profiles.length <= 1) return;
    showConfirm({
      title: "Delete Profile", message: "Delete permanently?", isDanger: true, onConfirm: async () => {
        await deleteProfile();
        closeConfirm();
      }
    });
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    fileHandlers.importScenes(file, (newScenes) => {
      setScenes(prev => [...prev, ...newScenes.filter(s => !prev.some(o => o.id === s.id))]);
      newScenes.forEach(s => persistenceService.saveScene(s));
      addToast("Imported scenes", 'success');
    }, () => addToast("Invalid JSON", 'error'));
    e.target.value = "";
  };

  const handleExportZip = async () => {
    setIsExporting(true);
    try {
      await fileHandlers.exportZip(profiles, scenes);
    } catch {
      addToast("ZIP export failed", 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportSceneZip = async (sceneId: string) => {
    const scene = scenes.find(s => s.id === sceneId);
    if (!scene) return;
    setSceneExportingId(sceneId);
    try {
      await fileHandlers.exportSceneZip(scene, activeProfileId);
    } catch {
      addToast("Export failed", 'error');
    } finally {
      setSceneExportingId(null);
    }
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onloadend = async () => {
      const b64 = r.result as string;
      await persistenceService.saveIdentityImage(activeProfile.id, b64);
      updateActiveProfile({ ...activeProfile, referenceImage: b64 });
    };
    r.readAsDataURL(f);
  };

  const handleTriggerSceneUpload = (id: string) => {
    setUploadTargetSceneId(id);
    setTimeout(() => sceneUploadRef.current?.click(), 0);
  };

  const handleUploadToScene = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !uploadTargetSceneId) return;
    const r = new FileReader();
    r.onloadend = async () => {
      const b64 = r.result as string;
      const url = await storageService.uploadImage(b64, `uploads/${uploadTargetSceneId}`);
      await persistenceService.saveGeneratedImage({
        id: `img_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        scene_id: uploadTargetSceneId,
        profile_id: activeProfileId,
        shot_id: null,
        shot_name: 'Manual Upload',
        url,
        created_at: new Date().toISOString()
      });
      addToast('Uploaded successfully', 'success');
    };
    r.readAsDataURL(f);
  };

  const handleTriggerOutfitUpload = (id: string) => {
    setOutfitTargetSceneId(id);
    setTimeout(() => outfitUploadRef.current?.click(), 0);
  };

  const handleUploadOutfit = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !outfitTargetSceneId) return;
    const r = new FileReader();
    r.onloadend = async () => {
      const b64 = r.result as string;
      await persistenceService.saveSceneOutfit(outfitTargetSceneId, b64);
      setSceneOutfits(prev => ({ ...prev, [outfitTargetSceneId]: b64 }));
      addToast("Updated outfit for scene", 'success');
    };
    r.readAsDataURL(f);
  };

  const handleRemoveOutfit = async (id: string) => {
    await persistenceService.deleteSceneOutfit(id);
    setSceneOutfits(prev => {
      const n = { ...prev };
      delete n[id];
      return n;
    });
    addToast("Removed pinned scene outfit", 'info');
  };

  const handleViewPrompt = (scene: Scene) => {
    const o = scene.outfit_changes || `${activeProfile.base_outfit.top} and ${activeProfile.base_outfit.bottom}`;
    const base = `CHARACTER: ${activeProfile.core_identity_prompt}. SCENE: She is ${scene.action}. OUTFIT: ${o}. ENVIRONMENT: ${scene.setting}.`;
    const final = scene.shots?.length ? scene.shots.map((sh, i) => `=== SHOT ${i + 1} ===\n${base}\n${sh.shot_type}, ${sh.camera_angle}`).join('\n\n') : base;
    setViewingPrompt({ title: scene.name, text: final });
  };

  const handleAddToQueue = (id: string) => {
    const count = addToQueue(id);
    if (count === false) {
      addToast("No shots configured on this scene", 'error');
    } else {
      addToast(`Enqueued ${count} shots`, 'success');
    }
  };

  const handleSaveScene = async (nS: Scene) => {
    await saveScene(nS);
    setEditingScene(null);
    setIsAddingScene(false);
  };

  const handleDeleteScene = (id: string) => {
    showConfirm({
      title: "Delete Scene", message: "This action cannot be undone.", isDanger: true, onConfirm: async () => {
        await deleteScene(id);
        addToast("Deleted scene", 'success');
        closeConfirm();
      }
    });
  };

  const handleDeleteSceneImage = async (id: string, url: string) => {
    showConfirm({
      title: "Delete Image", message: "Remove from gallery?", isDanger: true, onConfirm: async () => {
        const images = await persistenceService.loadGeneratedImages(id, activeProfileId);
        const img = images.find(i => i.url === url);
        if (img) await persistenceService.deleteGeneratedImage(img.id);
        closeConfirm();
      }
    });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 border-4 border-teal-500/20 border-t-teal-500 rounded-full animate-spin"></div>
        <div className="text-teal-400 font-bold">Connecting to Studio API...</div>
      </div>
    );
  }

  if (authEnabled && !currentUser) {
    return <LoginGate onAuthenticated={(user) => setCurrentUser(user)} />;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 border-4 border-teal-500/20 border-t-teal-500 rounded-full animate-spin"></div>
        <div className="text-teal-400 font-bold animate-pulse">Loading Studio Workspace...</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row min-h-screen">
      <div className="lg:hidden bg-gray-800 border-b border-gray-700 p-4 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3"><div className="w-8 h-8 bg-teal-500 text-gray-950 rounded flex items-center justify-center font-black">XM</div><span className="font-bold">XModel <span className="text-teal-400">AI Studio</span></span></div>
        <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 text-gray-400 hover:text-white">{isSidebarOpen ? <CloseIcon className="w-6 h-6" /> : <MenuIcon />}</button>
      </div>

      {isSidebarOpen && <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden" onClick={() => setIsSidebarOpen(false)} />}

      <Sidebar
        isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen}
        profiles={profiles} activeProfileId={activeProfileId} setActiveProfileId={setActiveProfileId}
        onDeleteProfile={handleDeleteProfile} onCloneProfile={cloneProfile}
        activeTab={activeTab} setActiveTab={setActiveTab}
        genState={genState} onTogglePause={togglePause} onClearQueue={clearQueue}
        onExportZip={handleExportZip} isExporting={isExporting}
        authEnabled={authEnabled} currentUser={currentUser} onLogout={handleLogout}
      />

      <main className="flex-1 p-4 lg:p-10 overflow-y-auto bg-gray-900/50 min-h-screen lg:h-screen">
        {genState.error && (
          <div className="mb-6 p-4 bg-red-900/30 border border-red-500/50 rounded-xl text-red-200 flex items-center justify-between">
            <div className="flex items-center gap-3"><ErrorIcon /><span className="text-sm">{genState.error}</span></div>
            <button onClick={() => setGenState(p => ({ ...p, error: null }))} className="text-red-400 p-1"><CloseIcon className="w-5 h-5" /></button>
          </div>
        )}

        {activeTab === 'profile' && <CharacterProfileView activeProfile={activeProfile} updateActiveProfile={updateActiveProfile} importProfileRef={importProfileRef} handleImportProfile={handleImportProfile} handleExportProfile={() => fileHandlers.exportProfile(activeProfile)} fileInputRef={fileInputRef} handleUploadImage={handleUploadImage} handleGenerateIdentity={handleGenerateIdentity} isGeneratingIdentity={isGeneratingIdentity} />}
        {activeTab === 'scenes' && (
          <SceneLibrary
            searchTerm={searchTerm} setSearchTerm={setSearchTerm} importJsonRef={importJsonRef} handleImportJson={handleImportJson} onAddScene={() => setIsAddingScene(true)}
            sceneUploadRef={sceneUploadRef} handleUploadToScene={handleUploadToScene}
            currentPage={currentPage} setCurrentPage={setCurrentPage} filteredScenes={filteredScenes} activeProfileId={activeProfileId} genState={genState}
            handleViewPrompt={handleViewPrompt} setViewingSceneImages={setViewingSceneImages} setEditingScene={setEditingScene}
            handleCloneScene={cloneScene} handleDeleteScene={handleDeleteScene} handleTriggerSceneUpload={handleTriggerSceneUpload} handleAddToQueue={handleAddToQueue}
            ITEMS_PER_PAGE={ITEMS_PER_PAGE} onExportScenes={fileHandlers.exportScenes} importExcludeImages={false} setImportExcludeImages={() => {}}
            sceneOutfits={sceneOutfits} onTriggerOutfitUpload={handleTriggerOutfitUpload} onRemoveOutfit={handleRemoveOutfit}
            imageCounts={imageCounts}
          />
        )}
        {activeTab === 'outfits' && (
          <OutfitCategoryManager
            outfits={outfits} setOutfits={setOutfits}
            categories={categories} setCategories={setCategories}
            addToast={addToast}
          />
        )}
        {activeTab === 'bundles' && <ShotBundleManager bundles={shotBundles} setBundles={setShotBundles} addToast={addToast} />}
        {activeTab === 'workflows' && (
          <WorkflowBuilderView
            profiles={profiles} outfits={outfits} scenes={scenes} shotBundles={shotBundles}
            workflows={workflows} setWorkflows={setWorkflows}
            onEnqueueShots={enqueueShots} addToast={addToast}
          />
        )}
        {activeTab === 'gallery' && <GalleryView scenes={scenes} activeProfileId={activeProfileId} activeProfileName={activeProfile.name} onSelectImage={(url, n) => setSelectedImage({ url, sceneName: n })} />}
        {activeTab === 'analytics' && (
          <AnalyticsView
            genState={genState}
            onRefreshQueue={refreshQueue}
            onTogglePause={togglePause}
            onClearQueue={clearQueue}
          />
        )}
      </main>

      <input type="file" ref={outfitUploadRef} className="hidden" accept="image/*" onChange={handleUploadOutfit} />

      {viewingPrompt && <ViewPromptModal data={viewingPrompt} onClose={() => setViewingPrompt(null)} />}
      {viewingSceneImages && <SceneGalleryModal scene={viewingSceneImages} activeProfileId={activeProfileId} activeProfileName={activeProfile.name} onClose={() => setViewingSceneImages(null)} onSelectImage={(url, n) => setSelectedImage({ url, sceneName: n })} onDeleteImage={u => handleDeleteSceneImage(viewingSceneImages.id, u)} onDownloadZip={() => handleExportSceneZip(viewingSceneImages.id)} isDownloading={sceneExportingId === viewingSceneImages.id} />}
      {selectedImage && <ImagePreviewModal data={selectedImage} onClose={() => setSelectedImage(null)} onSetIdentity={u => updateActiveProfile({ ...activeProfile, referenceImage: u })} />}
      {(editingScene || isAddingScene) && <SceneEditorModal editingScene={editingScene} onClose={() => { setEditingScene(null); setIsAddingScene(false); }} onSave={handleSaveScene} shotBundles={shotBundles} />}
      <div className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2">{toasts.map(t => <Toast key={t.id} toast={t} onClose={removeToast} />)}</div>
      {confirmModal && <ConfirmModal title={confirmModal.title} message={confirmModal.message} onConfirm={confirmModal.onConfirm} onCancel={closeConfirm} confirmText={confirmModal.confirmText} isDanger={confirmModal.isDanger} />}
    </div>
  );
}
