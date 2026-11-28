

import { useState, useEffect, useRef } from 'react';
import { geminiService } from '../services/geminiService';
import TrackerBridge from './TrackerBridge';
import { persistenceService } from '../services/persistenceService';
import { storageService } from '../services/storageService';
import { QueueItem } from "@/types.ts";
import { CDN_URL } from "../config";

const WORKER_ID = `worker_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
const GENERATION_DELAY = 3000; // Giảm delay để tối ưu tốc độ

const QUEUE_ONLY_DOMAINS: string[] = [];
const IS_QUEUE_ONLY = QUEUE_ONLY_DOMAINS.includes(window.location.hostname);

export const Worker = () => {
  const [logs, setLogs] = useState<string[]>([]);
  const [uiVersion, setUiVersion] = useState(-1);
  const [queueSize, setQueueSize] = useState(0);
  const [status, setStatus] = useState(IS_QUEUE_ONLY ? 'Queue-Only Mode' : 'Idle');
  const [processed, setProcessed] = useState(0);

  // Tracking ID state
  const [trackingId, setTrackingId] = useState<string | null>(null);

  // New State for Quota Handling
  const [isPaused, setIsPaused] = useState(false);
  const [pauseReason, setPauseReason] = useState<string | null>(null);

  // Refs for control flow to avoid re-render cycles
  const isProcessingRef = useRef(false);
  const isPausedRef = useRef(false); // Ref to track pause state immediately
  const lastVersionRef = useRef(-1);
  // Use ReturnType<typeof setTimeout> to avoid NodeJS.Timeout error in browser environment
  const checkTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Ref to hold trackingId availability access inside callbacks
  const trackingIdRef = useRef<string | null>(null);

  const log = (msg: string) => {
    console.log(msg);
    setLogs(prev => [`${new Date().toLocaleTimeString()}: ${msg}`, ...prev.slice(0, 49)]);
  };

  // Check if today's logs contain any quota errors
  const checkQuotaInLogs = async (tid: string) => {
    try {
      log(`🔍 Checking today's logs for previous Quota errors (ID: ${tid})...`);

      // Use persistenceService to load logs for today
      // Note: This loads all logs for the day, might be heavy if there are many logs
      const logs = await persistenceService.loadTrackingLogs(new Date());

      if (!logs || logs.length === 0) {
        log("✅ No logs found for today.");
        return;
      }
      setProcessed(logs.length);
      // Filter for this tracking_id and errors
      // persistenceService loads raw data, so we filter here
      const quotaError = logs.find((e: any) =>
        e.tracking_id === tid &&
        e.error_message && (
          e.error_message.includes('429') ||
          e.error_message.toLowerCase().includes('quota') ||
          e.error_message.includes('RESOURCE_EXHAUSTED')
        )
      );

      if (quotaError) {
        log(`⚠️ Found previous Quota Error today. Pausing worker.`);
        setIsPaused(true);
        isPausedRef.current = true;
        setPauseReason("⛔ Quota Exceeded (Found in logs). Paused automatically.");
        setStatus("Stopped (Quota Exceeded)");
      } else {
        log("✅ No quota errors found in recent logs. Starting worker...");
      }

    } catch (e) {
      console.error("Failed to check logs", e);
      log("⚠️ Failed to check logs, proceeding with caution.");
    }
  };

  /**
   * Resolves a hash into a base64 encoded image string via fetch.
   */
  const resolveHashToBase64 = async (hash: string): Promise<string | null> => {
    if (!hash || hash.length < 4) return null;

    const h1 = hash.substring(0, 2);
    const h2 = hash.substring(2, 4);
    const baseUrl = `${CDN_URL}/${h1}/${h2}/${hash}`;

    const extensions = ['.png', '.jpg'];
    for (const ext of extensions) {
      const url = `${baseUrl}${ext}`;
      try {
        const response = await fetch(url);
        if (response.ok) {
          const blob = await response.blob();
          return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.readAsDataURL(blob);
          });
        }
      } catch (err) {
        console.error(`Error fetching image from ${url}:`, err);
      }
    }

    return null;
  };

  const processTask = async (task: QueueItem) => {
    if (isProcessingRef.current || isPausedRef.current) return; // Don't process if paused (check Ref)
    isProcessingRef.current = true;

    log(`▶️ Processing: ${task.id}`);
    setStatus('Processing');

    const startTime = new Date().toISOString();

    try {
      log(`🎨 Generating image for scene: ${task.sceneSnapshot.id}...`);
      const targetScene = task.sceneSnapshot;
      const targetProfile = task.profileSnapshot;
      const referenceImageHash = targetProfile.referenceImageHash;
      log('img hash: ' + referenceImageHash);

      if (referenceImageHash) {
        log(`🔍 Resolving referenceImageHash: ${referenceImageHash}`);
        const base64 = await resolveHashToBase64(referenceImageHash);
        if (base64) {
          log(`✅ Hash resolved successfuly, updating referenceImage`);
          targetProfile.referenceImage = base64;
        } else {
          log(`⚠️ Could not resolve hash to base64 via fetch`);
        }
      }

      const startTime = new Date().toISOString();
      const tId = task.tracking_id || trackingIdRef.current || "auto_worker";

      const result = await geminiService.generateImage({
        character: targetProfile,
        scene: targetScene,
        creatorName: tId,
        shot: task.shotSnapshot,
        outfit: task.outfitSnapshot
      });

      const cdnInfo = await storageService.uploadImage(result.base64Img, `generated/${targetScene.id}/${targetProfile.id}`);
      log(`💾 Saving generated image with outfit_id: ${task.outfitSnapshot.id}`);

      const shotName = `${task.shotSnapshot.role} - ${task.shotSnapshot.shot_type}`;
      const completedAt = new Date().toISOString();

      const generatedImgId = `img_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      // 1. Lưu kết quả using persistenceService
      await persistenceService.saveGeneratedImage({
        id: generatedImgId,
        scene_id: task.sceneSnapshot.id,
        profile_id: task.profileSnapshot.id,
        shot_id: task.shotSnapshot.shot_id || null,
        shot_name: shotName,
        url: cdnInfo.url,
        created_at: new Date().toISOString(),
        shot_bundle_id: null,
        outfit_id: task.outfitSnapshot.id || null
      });

      log(`💾 Saved to database img: ${generatedImgId} now start save prompts usage`);

      // save prompts usage
      await persistenceService.savePromptsUsage(generatedImgId, result.prompts);

      // 2. Log usage using persistenceService

      await persistenceService.logUsage({
        tracking_id: tId,
        time_created: startTime,
        time_done: completedAt,
        status: 'success',
        scene_id: task.sceneSnapshot.id,
        shot_name: shotName,
        profile_id: task.profileSnapshot.id
      });
      console.log('✅ Usage logged for', tId);

      // 3. Complete task (Delete & Touch Metadata)
      await persistenceService.completeTask(task.id);

      log(`✅ Completed task: ${task.id}`);
      setProcessed(p => p + 1);

      // Delay nhỏ trước khi tiếp tục task mới
      await new Promise(r => setTimeout(r, GENERATION_DELAY));
    } catch (error: any) {
      log(`❌ Failed: ${error.message}`);

      // Check for Quota Error
      const isQuota = error.message.includes('429') ||
        error.message.toLowerCase().includes('quota') ||
        error.message.includes('RESOURCE_EXHAUSTED');

      if (isQuota) {
        setIsPaused(true);
        isPausedRef.current = true;
        setPauseReason("⛔ Quota Exceeded. Paused automatically.");
        setStatus("Stopped (Quota Exceeded)");
        log(`⛔ Quota Limit Reached. Pausing worker.`);
      }

      // Log failure usage
      const tId = task.tracking_id === "auto_worker" ? (trackingIdRef.current || "auto_worker") : task.tracking_id;
      await persistenceService.logUsage({
        tracking_id: tId,
        time_created: startTime,
        time_done: new Date().toISOString(),
        status: 'failed',
        scene_id: task.sceneSnapshot.id,
        shot_name: `${task.shotSnapshot.role} - ${task.shotSnapshot.shot_type}`,
        profile_id: task.profileSnapshot.id,
        error_message: error.message
      });

      // Mark task as failed (Delete & Touch Metadata)
      // Note: persistenceService.failTask simply deletes and updates metadata, effectively same as complete but semantically clear
      await persistenceService.failTask(task.id, error.message);

    } finally {
      isProcessingRef.current = false;
      // Only reset status and check queue if NOT paused (checking Ref for immediate update)
      if (!isPausedRef.current) {
        setStatus('Idle');
        checkQueue();
      }
    }
  };

  const resetProcessing = async () => {
    await persistenceService.resetProcessing();
    isProcessingRef.current = false;
    setStatus('Idle');
    checkQueue();
  }

  const checkQueue = async () => {
    // Nếu đang xử lý hoặc ở chế độ monitor HOẶC PAUSED (check Ref) thì không làm gì
    if (isProcessingRef.current || isPausedRef.current) return;

    try {
      // Use persistenceService to get metadata
      const meta = await persistenceService.getQueueMetadata();
      const serverVersion = meta?.version || 0;

      // Chỉ fetch queue nếu version thay đổi hoặc là lần đầu
      if (serverVersion !== lastVersionRef.current) {
        log(`🔄 Queue updated: v${lastVersionRef.current} → v${serverVersion}`);
        lastVersionRef.current = serverVersion;
        setUiVersion(serverVersion);

        // Usage persistenceService to load queue
        const queue = await persistenceService.loadQueue();
        setQueueSize(queue.length);

        if (IS_QUEUE_ONLY) {
          log(`⏸️ Monitor: ${queue.length} tasks in queue`);
          return;
        }

        const pending = queue.find((t: any) => t.status === 'pending');
        if (pending) {
          log(`🎯 Found pending task: ${pending.id}`);

          // Claim task using persistenceService
          const claimed = await persistenceService.claimTask(pending.id, WORKER_ID);

          if (claimed) {
            processTask(pending);
          } else {
            log(`⚠️ Failed to claim task ${pending.id}, might be picked up by another worker or updated.`);
          }
        }
      }
    } catch (error: any) {
      log(`❌ Check Error: ${error.message}`);
    }
  };

  const resumeWorker = () => {
    setIsPaused(false);
    isPausedRef.current = false;
    setPauseReason(null);
    setStatus("Idle");
    log("▶️ Resuming worker manually...");
    checkQueue(); // Trigger check immediately
  };

  // Initialize Worker when trackingId is available
  useEffect(() => {
    if (!trackingId) {
      log("⏳ Waiting for Tracking ID...");
      return;
    }

    // Prevent multiple initializations if trackingId changes
    if (checkTimeoutRef.current) clearTimeout(checkTimeoutRef.current);

    log(`🚀 Worker initialized with ID: ${trackingId}`);
    if (IS_QUEUE_ONLY) log(`⏸️ Mode: Monitoring Only`);

    const initWorker = async () => {
      // Check logs for existing quota issues on startup BEFORE starting loop
      if (!IS_QUEUE_ONLY) {
        await checkQuotaInLogs(trackingId);
      }

      // Start loop
      const runLoop = async () => {
        if (!isPausedRef.current) await checkQueue();
        checkTimeoutRef.current = setTimeout(runLoop, 3000);
      };

      runLoop();
    };

    initWorker();

    return () => {
      if (checkTimeoutRef.current) clearTimeout(checkTimeoutRef.current);
    };
  }, [trackingId]);

  return (
    <div style={{ padding: '20px', background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', minHeight: '100vh', color: '#fff' }}>
      <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
        <div style={{
          background: isPaused
            ? 'linear-gradient(135deg, rgba(239,68,68,0.2) 0%, rgba(185,28,28,0.2) 100%)'
            : IS_QUEUE_ONLY
              ? 'linear-gradient(135deg, rgba(251,191,36,0.1) 0%, rgba(239,68,68,0.1) 100%)'
              : 'linear-gradient(135deg, rgba(34,197,94,0.1) 0%, rgba(59,130,246,0.1) 100%)',
          borderRadius: '12px',
          padding: '16px',
          marginBottom: '16px',
          border: `1px solid ${isPaused ? '#ef4444' : IS_QUEUE_ONLY ? 'rgba(251,191,36,0.3)' : 'rgba(34,197,94,0.2)'}`
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '40px', height: '40px',
              background: isPaused
                ? '#ef4444'
                : IS_QUEUE_ONLY ? 'linear-gradient(135deg, #fbbf24 0%, #ef4444 100%)' : 'linear-gradient(135deg, #22c55e 0%, #3b82f6 100%)',
              borderRadius: '12px',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px'
            }}>
              {isPaused ? '⛔' : IS_QUEUE_ONLY ? '⏸️' : '🤖'}
            </div>
            <div>
              <h1 style={{
                fontSize: '18px', fontWeight: 'bold', margin: 0,
                background: isPaused
                  ? '#ef4444'
                  : IS_QUEUE_ONLY ? 'linear-gradient(135deg, #fbbf24 0%, #ef4444 100%)' : 'linear-gradient(135deg, #22c55e 0%, #3b82f6 100%)',
                WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
              }}>
                Art Worker {IS_QUEUE_ONLY && '(Monitor)'} {isPaused && '(PAUSED)'}
              </h1>
              <div style={{ color: '#3dc522ff', marginLeft: '12px', cursor: 'pointer', fontWeight: 'bold' }} onClick={resetProcessing} >Reset Processing</div>
              <p style={{ color: '#94a3b8', fontSize: '11px', margin: '2px 0 0 0', fontFamily: 'monospace' }}>{WORKER_ID} - {trackingId}</p>
            </div>

            {isPaused && (
              <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ color: '#ef4444', fontWeight: 'bold', fontSize: '14px' }}>{pauseReason}</span>
                <button
                  onClick={resumeWorker}
                  style={{
                    padding: '8px 16px',
                    background: '#22c55e',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '8px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  <span>▶️</span> Resume Worker
                </button>
              </div>
            )}

            {!isPaused && isProcessingRef.current && (
              <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div className="spinner" style={{ width: '12px', height: '12px', border: '2px solid #34d399', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                <span style={{ fontSize: '12px', color: '#34d399' }}>Processing...</span>
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', marginBottom: '16px' }}>
          <div style={{ background: 'rgba(30,41,59,0.6)', borderRadius: '16px', padding: '16px', border: '1px solid rgba(96,165,250,0.3)', backdropFilter: 'blur(10px)' }}>
            <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#60a5fa', marginBottom: '4px' }}>{queueSize}</div>
            <div style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: '600' }}>Tasks in Queue</div>
          </div>
          <div style={{ background: 'rgba(30,41,59,0.6)', borderRadius: '16px', padding: '16px', border: '1px solid rgba(52,211,153,0.3)', backdropFilter: 'blur(10px)' }}>
            <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#34d399', marginBottom: '4px' }}>{processed}</div>
            <div style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: '600' }}>Total Processed</div>
          </div>
          <div style={{ background: 'rgba(30,41,59,0.6)', borderRadius: '16px', padding: '16px', border: `1px solid ${status.includes('Stopped') || isPaused ? '#ef4444' : status === 'Idle' ? 'rgba(148,163,184,0.3)' : 'rgba(251,191,36,0.3)'}`, backdropFilter: 'blur(10px)' }}>
            <div style={{ fontSize: '20px', fontWeight: 'bold', color: status.includes('Stopped') || isPaused ? '#ef4444' : status === 'Idle' ? '#94a3b8' : '#fbbf24', marginBottom: '4px' }}>{status}</div>
            <div style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: '600' }}>Worker Status</div>
          </div>
          <div style={{ background: 'rgba(30,41,59,0.6)', borderRadius: '16px', padding: '16px', border: '1px solid rgba(167,139,250,0.3)', backdropFilter: 'blur(10px)' }}>
            <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#a78bfa', marginBottom: '4px' }}>v{uiVersion}</div>
            <div style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: '600' }}>System Version</div>
          </div>
        </div>

        <div style={{ background: 'rgba(0,0,0,0.5)', borderRadius: '20px', padding: '24px', border: '1px solid rgba(34,197,94,0.2)', backdropFilter: 'blur(10px)', boxShadow: '0 8px 32px rgba(0,0,0,0.3)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px', paddingBottom: '16px', borderBottom: '1px solid rgba(148,163,184,0.1)' }}>
            <div style={{ fontSize: '20px' }}>📋</div>
            <h2 style={{ fontSize: '18px', fontWeight: 'bold', margin: 0, color: '#22c55e' }}>Live Activity Stream</h2>
            <div style={{ marginLeft: 'auto', fontSize: '12px', color: '#64748b' }}>Latest actions first</div>
          </div>
          <div style={{ fontFamily: 'monospace', fontSize: '13px', height: '500px', overflow: 'auto', background: '#000', borderRadius: '12px', padding: '16px' }}>
            {logs.length === 0 && <div style={{ color: '#64748b', textAlign: 'center', padding: '20px' }}>System initializing...</div>}
            {logs.map((l, i) => (
              <div key={i} style={{
                color: l.includes('❌') || l.includes('⛔') ? '#f87171' : l.includes('✅') ? '#4ade80' : l.includes('⚠️') || l.includes('⏸️') ? '#fbbf24' : '#0ff',
                marginBottom: '6px',
                padding: '4px 8px',
                borderRadius: '4px',
                background: i === 0 ? 'rgba(34,197,94,0.1)' : 'transparent',
                transition: 'background 0.3s ease'
              }}>
                {l}
              </div>
            ))}
          </div>
        </div>
      </div>
      <TrackerBridge onTrackingIdFound={(id) => {
        log(`🆔 Tracking ID: ${id}`);
        setTrackingId(id);
        trackingIdRef.current = id;
      }} />
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};
