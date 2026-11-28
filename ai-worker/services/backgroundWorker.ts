import 'dotenv/config';
import { geminiService } from './geminiService';
import { persistenceService } from './persistenceService';
import { storageService } from './storageService';
import { QueueItem } from "../types";
import { API_KEY, API_URL, GEMINI_MODEL, GEMINI_SAFETY_THRESHOLD, SCHEMA } from "../config";
import { resolveHashToBase64 } from "@/utils/ImageHelper.ts";

// Configuration
const WORKER_ID = `bg_worker_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
const GENERATION_DELAY = (Number(process.env.GENERATION_DELAY_SECONDS) || 10) * 1000;
const QUOTA_WAIT_TIME = (Number(process.env.QUOTA_WAIT_TIME_MINUTES) || 30) * 60 * 1000;
const POLL_INTERVAL = (Number(process.env.POLL_INTERVAL_SECONDS) || 5) * 1000;

console.log(`🚀 XModel AI Studio Background Worker v2.0 Started`);
console.log(`🆔 Worker ID: ${WORKER_ID}`);
console.log(`🌐 Backend API: ${API_URL} (schema: ${SCHEMA})`);
console.log(`🔑 Backend Key: ${API_KEY ? 'Configured' : 'MISSING'}`);
console.log(`🤖 Gemini Keys: ${geminiService.getKeyCount()} key(s) | Model: ${GEMINI_MODEL} | Safety: ${GEMINI_SAFETY_THRESHOLD}`);
if (geminiService.getKeyCount() === 0) {
    console.warn(`⚠️  No GEMINI_API_KEY / GEMINI_API_KEYS configured. Worker will stay idle until a key is set.`);
}

let isProcessing = false;
let lastVersion = -1;
let forceDrainCheck = true;
let processedCount = 0;

async function processTask(task: QueueItem) {
    if (isProcessing) return;
    isProcessing = true;

    console.log(`▶️ Processing task: ${task.id}`);
    const startTime = new Date().toISOString();
    const tId = task.tracking_id || "background_worker";
    let nextDelay = GENERATION_DELAY;

    try {
        console.log(`🎨 Generating image for scene: ${task.sceneSnapshot.id}...`);

        const targetProfile = { ...task.profileSnapshot };
        if (targetProfile.referenceImageHash) {
            console.log(`🔍 Resolving referenceImageHash: ${targetProfile.referenceImageHash}`);
            const img = await resolveHashToBase64(targetProfile.referenceImageHash);
            if (img) {
                console.log(`✅ Hash resolved successfully, updating referenceImage`);
                targetProfile.referenceImage = `data:${img.mimeType};base64,${img.imgBase64}`;
            } else {
                console.warn(`⚠️ Could not resolve hash to base64 from storage/CDN`);
            }
        }

        const result = await geminiService.generateImage({
            character: targetProfile,
            scene: task.sceneSnapshot,
            creatorName: tId,
            shot: task.shotSnapshot || null,
            outfit: task.outfitSnapshot || null
        });

        console.log(`📤 Uploading image to storage...`);
        const cdnInfo = await storageService.uploadImage(result.base64Img, `generated/${task.sceneSnapshot.id}/${targetProfile.id}`);

        let imgBB: string | null = null;
        if (process.env.IMG_BB_KEY) {
            console.log(`📤 Uploading image to ImgBB...`);
            imgBB = await storageService.uploadImageBB(result.base64Img);
            if (imgBB) {
                console.log(`✅ ImgBB upload successful: ${imgBB}`);
            } else {
                console.warn(`⚠️ ImgBB upload failed, continuing without it`);
            }
        }

        if (task.sceneSnapshot?.id) {
            await persistenceService.upsertSceneThumbnail(task.sceneSnapshot.id, cdnInfo.url, imgBB);
        }
        if (task.outfitSnapshot?.id) {
            await persistenceService.upsertOutfitThumbnail(task.outfitSnapshot.id, cdnInfo.url, imgBB);
        }

        const shotName = task.shotSnapshot
            ? `${task.shotSnapshot.role} - ${task.shotSnapshot.shot_type}`
            : 'Single Shot';
        const completedAt = new Date().toISOString();
        const generatedImgId = `img_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

        console.log(`💾 Saving generated image: ${generatedImgId}`);
        await persistenceService.saveGeneratedImage({
            id: generatedImgId,
            scene_id: task.sceneSnapshot.id,
            profile_id: targetProfile.id,
            shot_id: task.shotSnapshot?.shot_id || null,
            shot_name: shotName,
            url: cdnInfo.url,
            created_at: completedAt,
            shot_bundle_id: null,
            outfit_id: task.outfitSnapshot?.id || null,
            imgBB
        });

        await persistenceService.savePromptsUsage(generatedImgId, result.prompts);

        await persistenceService.logUsage({
            tracking_id: tId,
            time_created: startTime,
            time_done: completedAt,
            status: 'success',
            scene_id: task.sceneSnapshot.id,
            shot_name: shotName,
            profile_id: targetProfile.id
        });

        await persistenceService.completeTask(task.id);

        processedCount++;
        console.log(`✅ Task Completed: ${task.id}. Total Processed: ${processedCount}`);
    } catch (error: any) {
        const errMsg = error?.message || String(error);
        console.error(`❌ Task Failed: ${task.id}`, errMsg);

        const isQuotaError =
            errMsg.includes('429') ||
            errMsg.toLowerCase().includes('quota') ||
            errMsg.includes('RESOURCE_EXHAUSTED');

        if (isQuotaError && geminiService.rotateOnQuota()) {
            // Release task back to pending so the next Gemini key can immediately retry it
            console.log(`🔁 Releasing task ${task.id} to retry with rotated Gemini key...`);
            await persistenceService.updateTaskStatus(task.id, 'pending');
            nextDelay = 2000;
        } else {
            await persistenceService.failTask(task.id, errMsg);
            await persistenceService.logUsage({
                tracking_id: tId,
                time_created: startTime,
                time_done: new Date().toISOString(),
                status: 'failed',
                scene_id: task.sceneSnapshot?.id || 'unknown',
                shot_name: task.shotSnapshot ? `${task.shotSnapshot.role} - ${task.shotSnapshot.shot_type}` : 'Single Shot',
                profile_id: task.profileSnapshot?.id || 'unknown',
                error_message: errMsg
            });

            if (isQuotaError) {
                console.error(`⛔ ALL GEMINI KEYS EXHAUSTED. Waiting ${QUOTA_WAIT_TIME / 60000} minutes before resetting keys...`);
                await new Promise((r) => setTimeout(r, QUOTA_WAIT_TIME));
                geminiService.resetExhaustedKeys();
            }
        }
    } finally {
        isProcessing = false;
        // Always drain remaining pending tasks before falling back to version-only polling
        forceDrainCheck = true;
        console.log(`⏳ Waiting ${nextDelay / 1000}s before checking next task...`);
        setTimeout(runLoop, nextDelay);
    }
}

async function runLoop() {
    if (isProcessing) return;

    if (geminiService.getKeyCount() === 0) {
        setTimeout(runLoop, POLL_INTERVAL * 3);
        return;
    }

    try {
        const paused = await persistenceService.loadQueuePaused();
        if (paused) {
            setTimeout(runLoop, POLL_INTERVAL);
            return;
        }

        const meta = await persistenceService.getQueueMetadata();
        const serverVersion = meta?.version || 0;

        if (forceDrainCheck || serverVersion !== lastVersion) {
            if (serverVersion !== lastVersion) {
                console.log(`🔄 Queue updated: v${lastVersion} → v${serverVersion}`);
                lastVersion = serverVersion;
            }
            forceDrainCheck = false;

            const queue = await persistenceService.loadQueue();
            const pending = queue.find((t: any) => t.status === 'pending' && t.sceneSnapshot && t.profileSnapshot);

            if (pending) {
                console.log(`🎯 Found pending task: ${pending.id}`);
                const claimed = await persistenceService.claimTask(pending.id, WORKER_ID);
                if (claimed) {
                    await processTask(pending);
                    return; // processTask schedules the next loop
                } else {
                    console.log(`⚠️ Failed to claim task ${pending.id}`);
                    forceDrainCheck = true;
                }
            } else {
                console.log(`😴 No pending tasks. Queue size: ${queue.length}`);
            }
        }
    } catch (error: any) {
        console.error(`❌ Loop Error: ${error.message}`);
    }

    setTimeout(runLoop, POLL_INTERVAL);
}

// Start the loop
runLoop();

// Handle graceful shutdown
process.on('SIGINT', () => {
    console.log('🛑 Shutting down worker...');
    process.exit(0);
});
process.on('SIGTERM', () => {
    console.log('🛑 Shutting down worker...');
    process.exit(0);
});
