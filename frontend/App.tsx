import React, { useEffect, useRef, useState } from 'react';

import { CharacterProfile, GeneratedImage, Outfit, Scene, ShotBundle } from './types';
import { INITIAL_CHARACTER } from './constants';
import { geminiService } from './services/geminiService';
import { persistenceService } from './services/persistenceService';
import { storageService } from './services/storageService';
import { authService } from './services/authService';
import { registerServiceWorker } from './services/swService';

// Hooks
import { useToast } from './hooks/useToast';
import { useProfiles } from './hooks/useProfiles';
import { useScenes } from './hooks/useScenes';
import { useQueue } from './hooks/useQueue';
import { useGeneratedImages } from './hooks/useGeneratedImages';

// Utils
import { fileHandlers } from './utils/fileHandlers';

// Components
import { Sidebar } from './components/Sidebar';
import { CharacterProfileView } from './components/CharacterProfileView';
import { SceneLibrary } from './components/SceneLibrary';
import { GalleryView } from './components/GalleryView';
import { QueueManager } from './components/QueueManager';
import { ShotManager } from './components/ShotManager';
import { ShotBundleManager } from './components/ShotBundleManager';
import { ViewPromptModal } from './components/Modals/ViewPromptModal';
import { OutfitManager } from './components/OutfitManager';
import { ImagePreviewModal } from './components/Modals/ImagePreviewModal';
import { SceneGalleryModal } from './components/Modals/SceneGalleryModal';
import { SceneEditorModal } from './components/Modals/SceneEditorModal';
import { BundleSelectionModal } from './components/Modals/BundleSelectionModal';
import { ConfirmModal } from './components/Modals/ConfirmModal';
import { Toast } from './components/Shared/Toast';
import { CloseIcon, ErrorIcon, MenuIcon } from './components/Shared/Icons';
import TrackerBridge from './components/TrackerBridge';
import { AuthModal } from './components/Modals/AuthModal';
import { CategoryManager } from './components/CategoryManager';
import { TrackingManager } from './components/TrackingManager';
import { Settings } from './components/Settings';
import { WorkflowCanvas } from './components/Workflow/WorkflowCanvas';

export default function App() {
  // const navigate = useNavigate(); // Removed router
  // const location = useLocation(); // Removed router
  const [userName, setUserName] = useState<string>("Studio Creator");
  const [shotBundles, setShotBundles] = useState([] as ShotBundle[]);
  const [outfits, setOutfits] = useState([] as Outfit[]);

  // Custom Navigation State
  const [activeTab, setActiveTabState] = useState<'profile' | 'scenes' | 'gallery' | 'queue' | 'shots' | 'bundles' | 'tracking' | 'outfits' | 'categories' | 'settings' | 'workflow'>('profile');

  const setActiveTab = (tab: string) => setActiveTabState(tab as any);
  const [isLoading, setIsLoading] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [isGeneratingIdentity, setIsGeneratingIdentity] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [sceneExportingId, setSceneExportingId] = useState<string | null>(null);
  const ITEMS_PER_PAGE = 12;

  const { toasts, addToast, removeToast } = useToast();
  const { scenes, setScenes, sceneOutfits, searchTerm,
    setSearchTerm, filteredScenes, saveScene, deleteScene, cloneScene, categories, selectedCategoryId, setSelectedCategoryId, refreshCategories } = useScenes();
  const { profiles, setProfiles, activeProfileId, setActiveProfileId, activeProfile, updateActiveProfile, cloneProfile, deleteProfile } = useProfiles(isLoading);
  const [trackingId, setTrackingId] = useState<string | null>(() => localStorage.getItem('app_tracking_id'));

  const handleSetTrackingId = (id: string) => {
    if (!localStorage.getItem('app_tracking_id')) {
      localStorage.setItem('app_tracking_id', id);
      setTrackingId(id);
    } else if (!trackingId) {
      setTrackingId(localStorage.getItem('app_tracking_id'));
    }
  };
  const { genState, setGenState, addToQueue, togglePause, clearQueue, removeTask, isBulkInserting, bulkInsertProgress } = useQueue(scenes,
    profiles, activeProfileId, updateActiveProfile, userName, sceneOutfits, trackingId);
  const { imageCounts, sceneThumbnails, refreshImageCounts } = useGeneratedImages(activeProfileId);

  const [confirmModal, setConfirmModal] = useState<{ isOpen: boolean; title: string; message: string; onConfirm: () => void; isDanger?: boolean; confirmText?: string; } | null>(null);
  const [inputModal, setInputModal] = useState<{ isOpen: boolean; title: string; placeholder: string; onConfirm: (value: string) => void; } | null>(null);
  const [viewingPrompt, setViewingPrompt] = useState<{ title: string; text: string } | null>(null);
  const [editingScene, setEditingScene] = useState<Scene | null>(null);
  const [isAddingScene, setIsAddingScene] = useState(false);
  const [selectedImage, setSelectedImage] = useState<GeneratedImage | null>(null);
  const [viewingSceneImages, setViewingSceneImages] = useState<Scene | null>(null);
  const [showBundleSelection, setShowBundleSelection] = useState(false);
  const [scenesToGenerate, setScenesToGenerate] = useState<Scene[]>([]);
  const [authReady, setAuthReady] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [trackingName, setTrackingName] = useState<string | null>(null);
  const [currentSchema, setCurrentSchema] = useState<string>('default');
  const [availableSchemas, setAvailableSchemas] = useState<string[]>(['default', 'dev']);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const importJsonRef = useRef<HTMLInputElement>(null);
  const importProfileRef = useRef<HTMLInputElement>(null);
  const sceneUploadRef = useRef<HTMLInputElement>(null);
  const sceneCoverUploadRef = useRef<HTMLInputElement>(null);
  const outfitUploadRef = useRef<HTMLInputElement>(null);
  const [uploadTargetSceneId, setUploadTargetSceneId] = useState<string | null>(null);

  useEffect(() => { setCurrentPage(1); }, [searchTerm, activeProfileId, activeTab]);

  // Register Service Worker for image caching
  useEffect(() => {
    registerServiceWorker().then(() => console.log('sw registered'));
  }, []);

  // Verify backend auth config & JWT session
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const cfg = await authService.getConfig();
        if (!cfg.authEnabled) {
          setIsAuthenticated(true);
        } else {
          const user = await authService.verifySession();
          setIsAuthenticated(!!user);
        }
      } catch {
        setIsAuthenticated(false);
      } finally {
        setAuthReady(true);
      }
    };
    checkAuth();

    const onUnauthorized = () => setIsAuthenticated(false);
    window.addEventListener('xmodel:unauthorized', onUnauthorized);
    return () => window.removeEventListener('xmodel:unauthorized', onUnauthorized);
  }, []);

  const showConfirm = (options: any) => setConfirmModal({ ...options, isOpen: true });
  const closeConfirm = () => setConfirmModal(null);
  const showInput = (options: any) => setInputModal({ ...options, isOpen: true });
  const closeInput = () => setInputModal(null);

  // Fetch tracking name when ID changes
  useEffect(() => {
    if (!authReady || !isAuthenticated) return;
    const fetchTrackingName = async () => {
      if (!trackingId) return;
      try {
        const infos = await persistenceService.loadTrackingInfos();
        if (infos[trackingId]) {
          setTrackingName(infos[trackingId]);
        } else {
          setTrackingName(null);
        }
      } catch (e) {
        console.error("Failed to fetch tracking info");
      }
    };
    fetchTrackingName();
  }, [trackingId, authReady, isAuthenticated]);

  // Initialize data once authenticated
  useEffect(() => {
    if (!authReady || !isAuthenticated) return;

    const initData = async () => {
      setIsLoading(true);
      try {
        // Load schema first (must be sequential)
        const schema = await persistenceService.loadCurrentSchema();
        setCurrentSchema(schema);
        const schemas = await persistenceService.listSchemas();
        setAvailableSchemas(schemas);

        // ✅ OPTIMIZATION: Parallel loading with Promise.all
        console.log('🚀 Starting Promise.all for initial data...');
        const results = await Promise.allSettled([
          persistenceService.loadCategories().then(d => { console.log('✅ Categories loaded'); return d; }),
          persistenceService.getSetting("user_name").then(d => { console.log('✅ User name loaded'); return d; }),
          persistenceService.loadProfiles().then(d => { console.log('✅ Profiles loaded'); return d; }),
          persistenceService.loadScenes().then(d => { console.log('✅ Scenes loaded'); return d; }),
          persistenceService.loadShotBundles().then(d => { console.log('✅ Shot bundles loaded'); return d; }),
          persistenceService.loadOutfits().then(d => { console.log('✅ outfits loaded'); return d; }),
          persistenceService.loadQueue().then(d => { console.log('✅ Queue loaded'); return d; }),
          persistenceService.loadQueuePaused().then(d => { console.log('✅ Queue paused state loaded'); return d; })
        ]);
        console.log('🏁 Promise.all settled', results);

        const [
          cats,
          savedName,
          savedProfiles,
          savedScenes,
          savedShotBundles,
          savedOutfits,
          savedQueue,
          savedPaused
        ] = results.map(r => r.status === 'fulfilled' ? r.value : undefined);

        if (results.some(r => r.status === 'rejected')) {
          console.error('❌ Some initial data failed to load:', results.filter(r => r.status === 'rejected'));
          addToast("Một số dữ liệu không tải được", 'info');
        }

        // Apply loaded data
        refreshCategories();
        if (savedName) setUserName(savedName);

        if (savedProfiles.length > 0) {
          setProfiles(savedProfiles);
          const lastActiveId = await persistenceService.loadLastActiveProfileId();
          setActiveProfileId(lastActiveId && savedProfiles.some((p: CharacterProfile) => p.id === lastActiveId) ? lastActiveId : savedProfiles[0].id);
        } else {
          setProfiles([INITIAL_CHARACTER]);
          setActiveProfileId(INITIAL_CHARACTER.id);
          await persistenceService.saveProfile(INITIAL_CHARACTER);
        }

        if (savedScenes) {
          setScenes(savedScenes);
        }

        if (savedShotBundles && savedShotBundles.length > 0) {
          setShotBundles(savedShotBundles);
        }

        if (savedOutfits) {
          setOutfits(savedOutfits);
        }

        if (savedQueue) {
          setGenState(prev => ({ ...prev, queue: savedQueue, isPaused: savedPaused || savedQueue.length > 0 }));
        }
      } catch (err) {
        addToast("Lỗi tải dữ liệu", 'error');
      } finally {
        setIsLoading(false);
      }
    };

    // Ensure tracking ID exists for dev/queue-only mode
    if (!localStorage.getItem('app_tracking_id') && persistenceService.isQueueOnlyMode()) {
      const newId = `user_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`;
      localStorage.setItem('app_tracking_id', newId);
      setTrackingId(newId);
    }

    initData();
  }, [authReady, isAuthenticated]);

  const handleAuthenticated = () => {
    setIsAuthenticated(true);
  };

  const handleSchemaChange = async (schema: string) => {
    console.log('🔄 handleSchemaChange called with:', schema);
    if (schema === 'new') {
      showInput({
        title: 'Create New Schema',
        placeholder: 'Enter schema name (lowercase, numbers, underscore only)',
        onConfirm: async (name: string) => {
          console.log('✨ Creating new schema:', name);
          if (name && /^[a-z0-9_]+$/.test(name)) {
            await persistenceService.createSchema(name);
            await persistenceService.saveCurrentSchema(name);
            console.log('✅ Schema created, reloading...');
            window.location.reload();
          } else {
            addToast('Invalid schema name format', 'error');
          }
          closeInput();
        }
      });
    } else {
      console.log('💾 Saving schema:', schema);
      await persistenceService.saveCurrentSchema(schema);
      console.log('✅ Schema saved, reloading...');
      // window.location.reload();
    }
  };

  const handleGenerateIdentity = async () => {
    if (isGeneratingIdentity) return;
    setIsGeneratingIdentity(true);
    const identityScene: Scene = { id: "temp_identity", name: "Calibration", action: "looking directly at camera", setting: "studio background" };
    const startTime = new Date().toISOString();
    try {
      const imageUrl = await geminiService.generateImage({
        character: activeProfile,
        scene: identityScene,
        creatorName: userName,
        shot: null,
        outfit: null
      });
      const publicUrl = await storageService.uploadImage(imageUrl, `identity/${activeProfile.id}`);
      updateActiveProfile({ ...activeProfile, referenceImage: publicUrl.url });
      setSelectedImage({ id: `img_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`, scene_id: identityScene.id, profile_id: activeProfile.id, shot_id: null, shot_name: 'Identity Preview', url: imageUrl, created_at: new Date().toISOString() });
      addToast("Tạo định danh thành công", 'success');
      refreshImageCounts();

      // Log Usage
      await persistenceService.logUsage({
        tracking_id: trackingId,
        time_created: startTime,
        time_done: new Date().toISOString(),
        status: 'success',
        scene_id: identityScene.id,
        shot_name: 'Identity Generation',
        profile_id: activeProfile.id
      });
    } catch (err: any) {
      addToast(`Lỗi: ${err.message}`, 'error');
      // Log Usage Error
      await persistenceService.logUsage({
        tracking_id: trackingId,
        time_created: startTime,
        time_done: new Date().toISOString(),
        status: 'failed',
        scene_id: identityScene.id,
        shot_name: 'Identity Generation',
        profile_id: activeProfile.id,
        error_message: err.message
      });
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
      addToast("Nhập profile thành công", 'success');
    }, () => addToast("Lỗi JSON", 'error'));
    e.target.value = "";
  };

  const handleDeleteProfile = () => {
    if (profiles.length <= 1) return;
    showConfirm({
      title: "Xóa Profile", message: "Xóa vĩnh viễn?", isDanger: true, onConfirm: async () => {
        await deleteProfile();
        closeConfirm();
      }
    });
  };

  const [importProgress, setImportProgress] = useState<{ show: boolean; current: number; total: number } | null>(null);

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    fileHandlers.importScenes(file, async (newScenes) => {
      const filtered = newScenes.filter(s => !scenes.some(o => o.id === s.id));
      if (filtered.length === 0) {
        addToast("Không có scene mới", 'info');
        return;
      }

      setImportProgress({ show: true, current: 0, total: filtered.length });
      await persistenceService.bulkSaveScenes(filtered);
      setImportProgress({ show: true, current: filtered.length, total: filtered.length });

      setScenes(prev => [...prev, ...filtered]);
      setImportProgress(null);
      addToast(`Nhập ${filtered.length} scenes thành công`, 'success');
    }, () => addToast("Lỗi JSON", 'error'));

    e.target.value = "";
  };

  const handleExportZip = async () => {
    setIsExporting(true);
    try {
      await fileHandlers.exportZip(profiles, scenes);
    } catch (e) {
      addToast("Lỗi xuất ZIP", 'error');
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
    } catch (e) {
      addToast("Lỗi", 'error');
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
      const res = await storageService.uploadImage(b64, `uploads/${uploadTargetSceneId}`);
      const url = res.url;

      // Save to generated_images table
      await persistenceService.saveGeneratedImage({
        id: `img_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
        scene_id: uploadTargetSceneId,
        profile_id: activeProfileId,
        shot_id: null,
        shot_name: 'Manual Upload',
        url: url,
        created_at: new Date().toISOString()
      });

      addToast('Uploaded successfully', 'success');
    };
    r.readAsDataURL(f);
  };

  const handleTriggerSceneCoverUpload = (id: string) => {
    setUploadTargetSceneId(id);
    setTimeout(() => sceneCoverUploadRef.current?.click(), 0);
  };

  const handleUploadSceneCover = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !uploadTargetSceneId) return;
    const r = new FileReader();
    r.onloadend = async () => {
      const b64 = r.result as string;
      const res = await storageService.uploadImage(b64, `scenes/${uploadTargetSceneId}`);
      const url = res.url;

      const scene = scenes.find(s => s.id === uploadTargetSceneId);
      if (scene) {
        const updatedScene = { ...scene, image: { url: url, isDisabled: false } };
        await persistenceService.saveScene(updatedScene);
        setScenes(prev => prev.map(s => s.id === uploadTargetSceneId ? updatedScene : s));
        addToast('Scene image updated', 'success');
      }
    };
    r.readAsDataURL(f);
  };

  const handleClearSceneImageUrl = async (sceneId: string) => {
    const scene = scenes.find(s => s.id === sceneId);
    if (!scene) return;
    const { image, ...rest } = scene;
    const updatedScene = { ...rest };
    await persistenceService.saveScene(updatedScene);
    setScenes(prev => prev.map(s => s.id === sceneId ? updatedScene : s));
    addToast('Scene image cleared', 'success');
  };

  const handleToggleSceneImageDisabled = async (sceneId: string) => {
    const scene = scenes.find(s => s.id === sceneId);
    if (!scene || !scene.image) return;
    const updatedScene = { ...scene, image: { ...scene.image, isDisabled: !scene.image.isDisabled } };
    await persistenceService.saveScene(updatedScene);
    setScenes(prev => prev.map(s => s.id === sceneId ? updatedScene : s));
    addToast(updatedScene.image.isDisabled ? 'Scene image disabled' : 'Scene image enabled', 'success');
  };

  const handleViewPrompt = (scene: Scene) => {
    const o = `${activeProfile.base_outfit.top} and ${activeProfile.base_outfit.bottom}`;
    const base = `CHARACTER: XEM TAM DI SUA SAU. SCENE: She is ${scene.action}. OUTFIT: ${o}. ENVIRONMENT: ${scene.setting}.`;
    setViewingPrompt({ title: scene.name, text: base });
  };

  const handleGenerateScene = async (sceneId: string,
    bundleId: string,
    outfitId: string | null) => {
    const scene = scenes.find(s => s.id === sceneId);
    const bundle = shotBundles.find(b => b.id === bundleId);

    if (!scene || !bundle) {
      return;
    }

    // Get outfit if selected
    let outfit: Outfit | undefined;
    if (outfitId) {
      const outfits = await persistenceService.loadOutfits();
      outfit = outfits.find(o => o.id === outfitId);
    }

    if (!outfit) {
      return;
    }

    // Add to queue
    const count = await addToQueue(scene, bundle.shots, outfit);
    if (count !== false) {
      addToast(`Added ${count} tasks to queue`, 'success');
    }
  };

  const handleExportFilteredScenes = () => {
    fileHandlers.exportScenes(filteredScenes);
  };

  const handleGenerateAllScenes = (scenesToGen: Scene[]) => {
    if (scenesToGen.length === 0) return;
    setScenesToGenerate(scenesToGen);
    setShowBundleSelection(true);
  };

  const handleBundleSelection = async (bundleId: string, outfit: Outfit) => {
    const bundle = shotBundles.find(b => b.id === bundleId);
    if (!bundle) return;

    let totalTasks = 0;
    // Use scenesToGenerate from state
    for (const scene of scenesToGenerate) {
      // Add to queue with override
      const count = await addToQueue(scene, bundle.shots, outfit);
      if (count !== false) totalTasks += count;
    }

    if (totalTasks > 0) {
      addToast(`Added ${totalTasks} tasks to queue`, 'success');
    }
    setScenesToGenerate([]); // Clear after use
  };

  const handleSaveScene = async (nS: Scene) => {
    await saveScene(nS);
    setEditingScene(null);
    setIsAddingScene(false);
  };

  const handleDeleteScene = (id: string) => {
    showConfirm({
      title: "Xóa Bối Cảnh", message: "Hành động không thể hoàn tác.", isDanger: true, onConfirm: async () => {
        await deleteScene(id);
        addToast("Đã xóa", 'success');
        closeConfirm();
      }
    });
  };

  const handleDeleteSceneImage = async (id: string, url: string) => {
    showConfirm({
      title: "Xóa ảnh", message: "Xóa khỏi bộ sưu tập?", isDanger: true, onConfirm: async () => {
        // Delete from generated_images table
        const images = await persistenceService.loadGeneratedImages(id, activeProfileId);
        const img = images.find(i => i.url === url);
        if (img) {
          await persistenceService.deleteGeneratedImage(img.id);
        }
        closeConfirm();
      }
    });
  };

  if (!authReady) return <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center gap-4"><div className="w-12 h-12 border-4 border-teal-500/20 border-t-teal-500 rounded-full animate-spin"></div><div className="text-teal-400 font-bold">Connecting to Studio API...</div></div>;
  if (!isAuthenticated) return <AuthModal onAuthenticated={handleAuthenticated} />;
  if (isLoading) return <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center gap-4"><div className="w-12 h-12 border-4 border-teal-500/20 border-t-teal-500 rounded-full animate-spin"></div><div className="text-teal-400 font-bold animate-pulse">Initializing Database...</div></div>;

  return (
    <div className="flex flex-col lg:flex-row min-h-screen">
      <div className="lg:hidden bg-gray-800 border-b border-gray-700 p-4 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3"><div className="w-8 h-8 bg-teal-500 rounded flex items-center justify-center font-bold">LT</div><span className="font-bold">XModel <span className="text-teal-400">AI</span></span></div>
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
        trackingId={trackingId} trackingName={trackingName}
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
            handleCloneScene={cloneScene}
            handleDeleteScene={handleDeleteScene}
            handleTriggerSceneUpload={handleTriggerSceneUpload}
            sceneCoverUploadRef={sceneCoverUploadRef}
            handleUploadSceneCover={handleUploadSceneCover}
            handleTriggerSceneCoverUpload={handleTriggerSceneCoverUpload}
            onClearImageUrl={handleClearSceneImageUrl}
            onToggleImageDisabled={handleToggleSceneImageDisabled}
            ITEMS_PER_PAGE={ITEMS_PER_PAGE}
            onExportScenes={fileHandlers.exportScenes}
            onExportFilteredScenes={handleExportFilteredScenes}
            onGenerateAllScenes={handleGenerateAllScenes}
            importExcludeImages={false}
            setImportExcludeImages={() => { }}
            sceneOutfits={sceneOutfits}
            imageCounts={imageCounts}
            sceneThumbnails={sceneThumbnails}
            categories={categories}
            selectedCategoryId={selectedCategoryId}
            setSelectedCategoryId={setSelectedCategoryId}
            onRefreshImages={refreshImageCounts}
            shotBundles={shotBundles}
            onGenerateScene={handleGenerateScene}
          />
        )}
        {activeTab === 'gallery' && (
          <GalleryView
            scenes={scenes}
            activeProfileId={activeProfileId}
            activeProfileName={activeProfile.name}
            onSelectImage={(img) => setSelectedImage(img)}
          />
        )}
        {activeTab === 'queue' && <QueueManager genState={genState} onTogglePause={togglePause} onClearQueue={clearQueue} onRemoveTask={removeTask} />}
        {activeTab === 'shots' && <ShotManager addToast={addToast} />}
        {activeTab === 'bundles' && <ShotBundleManager bundles={shotBundles}
          setBundles={setShotBundles}
          addToast={addToast} scenes={scenes}
          onAddToQueue={addToQueue} />}

        {activeTab === 'tracking' && <TrackingManager addToast={addToast} />}
        {activeTab === 'categories' && <CategoryManager categories={categories} setCategories={async (cats) => { await persistenceService.bulkSaveCategories(cats); }} onRefresh={refreshCategories} addToast={addToast} />}
        {activeTab === 'outfits' && (
          <OutfitManager
            scenes={scenes}
            shotBundles={shotBundles}
            onAddToQueue={addToQueue}
            addToast={addToast}
          />
        )}
        {activeTab === 'settings' && <Settings currentSchema={currentSchema}
          availableSchemas={availableSchemas}
          onSchemaChange={handleSchemaChange}
          onNavigate={setActiveTab} />}
        {activeTab === 'workflow' && <WorkflowCanvas profiles={profiles}
          scenes={scenes}
          shotBundles={shotBundles}
          outfits={outfits}
          activeProfile={activeProfile}
          userName={userName}
          addToQueue={addToQueue}
          addToast={addToast} />}
      </main>

      <input type="file" ref={outfitUploadRef} className="hidden" accept="image/*" />
      <input type="file" ref={importProfileRef} className="hidden" accept=".json" onChange={handleImportProfile} />
      <input type="file" ref={sceneCoverUploadRef} className="hidden" accept="image/*" onChange={handleUploadSceneCover} />

      {viewingPrompt && <ViewPromptModal data={viewingPrompt} onClose={() => setViewingPrompt(null)} />}
      {viewingSceneImages && <SceneGalleryModal scene={viewingSceneImages}
        activeProfileId={activeProfileId}
        activeProfileName={activeProfile.name}
        onClose={() => setViewingSceneImages(null)}
        onSelectImage={(img) => setSelectedImage(img)}
        onDeleteImage={u => handleDeleteSceneImage(viewingSceneImages.id, u)}
        onDownloadZip={() => handleExportSceneZip(viewingSceneImages.id)}
        isDownloading={sceneExportingId === viewingSceneImages.id} />}
      {selectedImage && (
        <ImagePreviewModal
          image={selectedImage}
          sceneName={scenes.find(s => s.id === selectedImage.scene_id)?.name || 'Unknown Scene'}
          onClose={() => setSelectedImage(null)}
          onSetIdentity={u => updateActiveProfile({ ...activeProfile, referenceImage: u })}
        />
      )}
      {(editingScene || isAddingScene) && <SceneEditorModal editingScene={editingScene} onClose={() => { setEditingScene(null); setIsAddingScene(false); }} onSave={handleSaveScene} shotBundles={shotBundles} categories={categories} onCategoryCreate={refreshCategories} />}
      {showBundleSelection && <BundleSelectionModal isOpen={showBundleSelection}
        onClose={() => setShowBundleSelection(false)}
        bundles={shotBundles}
        onConfirm={handleBundleSelection}
        sceneCount={scenesToGenerate.length} />}
      <div className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2">{toasts.map(t => <Toast key={t.id} toast={t} onClose={removeToast} />)}</div>
      {confirmModal && <ConfirmModal title={confirmModal.title} message={confirmModal.message} onConfirm={confirmModal.onConfirm} onCancel={closeConfirm} confirmText={confirmModal.confirmText} isDanger={confirmModal.isDanger} />}
      {inputModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-gray-800 border border-gray-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-6">
              <h3 className="text-xl font-bold text-white mb-4">{inputModal.title}</h3>
              <input
                id="schema-input"
                type="text"
                placeholder={inputModal.placeholder}
                className="w-full bg-gray-900 border border-gray-600 rounded-lg p-3 text-white focus:border-teal-500 outline-none"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const value = (e.target as HTMLInputElement).value;
                    inputModal.onConfirm(value);
                  } else if (e.key === 'Escape') {
                    closeInput();
                  }
                }}
                autoFocus
              />
            </div>
            <div className="bg-gray-900/50 p-4 flex gap-3 justify-end border-t border-gray-700">
              <button onClick={closeInput} className="px-4 py-2 rounded-lg text-sm font-bold text-gray-400 hover:bg-gray-800 transition-all">Cancel</button>
              <button
                onClick={() => {
                  const input = document.getElementById('schema-input') as HTMLInputElement;
                  inputModal.onConfirm(input?.value || '');
                }}
                className="px-4 py-2 rounded-lg text-sm font-bold text-white bg-teal-600 hover:bg-teal-500 shadow-lg transition-all"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Progress Modal */}
      {importProgress && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-gray-800 border border-gray-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-6">
              <h3 className="text-xl font-bold text-white mb-4">Importing Scenes...</h3>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Progress</span>
                  <span className="text-teal-400 font-bold">{importProgress.current} / {importProgress.total}</span>
                </div>
                <div className="w-full bg-gray-900 rounded-full h-3 overflow-hidden">
                  <div
                    className="bg-teal-500 h-full transition-all duration-300 rounded-full"
                    style={{ width: `${(importProgress.current / importProgress.total) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Inserting Queue Progress Modal */}
      {isBulkInserting && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-gray-800 border border-gray-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-6">
              <h3 className="text-xl font-bold text-white mb-4">Adding to Queue...</h3>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Please wait, saving tasks to database</span>
                  <span className="text-teal-400 font-bold">{bulkInsertProgress.current} / {bulkInsertProgress.total}</span>
                </div>
                <div className="w-full bg-gray-900 rounded-full h-3 overflow-hidden">
                  <div
                    className="bg-teal-500 h-full transition-all duration-300 rounded-full"
                    style={{ width: `${(bulkInsertProgress.current / bulkInsertProgress.total) * 100}%` }}
                  />
                </div>
                <p className="text-xs text-gray-400 text-center animate-pulse">Processing in chunks to ensure stability...</p>
              </div>
            </div>
          </div>
        </div>
      )}
      {!persistenceService.isQueueOnlyMode() && <TrackerBridge onTrackingIdFound={handleSetTrackingId} />}
    </div>
  );
}
