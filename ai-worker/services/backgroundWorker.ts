import 'dotenv/config';
import { geminiService } from './geminiService';
import { persistenceService } from './persistenceService';
import { storageService } from './storageService';
import { QueueItem } from "../types";
import { API_KEY } from "../config";
import * as fs from 'fs';
import * as path from 'path';
import { resolveHashToBase64 } from "@/utils/ImageHelper.ts";

// Configuration
const WORKER_ID = `bg_worker_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
const GENERATION_DELAY = (Number(process.env.GENERATION_DELAY_SECONDS) || 10) * 1000;
const QUOTA_WAIT_TIME = (Number(process.env.QUOTA_WAIT_TIME_MINUTES) || 30) * 60 * 1000;
const POLL_INTERVAL = 5000;

console.log(`🚀 Background Worker Started`);
console.log(`🆔 Worker ID: ${WORKER_ID}`);
console.log(`🔑 Config API Key: ${API_KEY ? 'Set' : 'MISSING'}`);
console.log(`🔑 Process API Key: ${process.env.API_KEY ? 'Set' : 'MISSING'}`);

let isProcessing = false;
let lastVersion = -1;
let processedCount = 0;

async function processTask(task: QueueItem) {
    if (isProcessing) return;
    isProcessing = true;

    console.log(`▶️ Processing task: ${task.id}`);
    const startTime = new Date().toISOString();
    const tId = task.tracking_id || "background_worker";

    try {
        console.log(`🎨 Generating image for scene: ${task.sceneSnapshot.id}...`);

        const targetProfile = task.profileSnapshot;
        if (targetProfile.referenceImageHash) {
            console.log(`🔍 Resolving referenceImageHash: ${targetProfile.referenceImageHash}`);
            const img = await resolveHashToBase64(targetProfile.referenceImageHash);
            if (img) {
                console.log(`✅ Hash resolved successfuly, updating referenceImage`);
                targetProfile.referenceImage = `data:${img.mimeType};base64,${img.imgBase64}`;
            } else {
                console.warn(`⚠️ Could not resolve hash to base64 from filesystem`);
            }
        }

        const result = await geminiService.generateImage({
            character: task.profileSnapshot,
            scene: task.sceneSnapshot,
            creatorName: tId,
            shot: task.shotSnapshot,
            outfit: task.outfitSnapshot
        });

        console.log(`📤 Uploading image to storage...`);
        const cdnInfo = await storageService.uploadImage(result.base64Img, `generated/${task.sceneSnapshot.id}/${task.profileSnapshot.id}`);

        console.log(`📤 Uploading image to ImgBB...`);
        const imgBB = await storageService.uploadImageBB(result.base64Img);
        if (imgBB) {
            console.log(`✅ ImgBB upload successful: ${imgBB}`);
        } else {
            console.warn(`⚠️ ImgBB upload failed, continuing without it`);
        }

        if (task.sceneSnapshot?.id) {
            console.log(`💾 Upserting scene thumbnail for ${task.sceneSnapshot.id}`);
            await persistenceService.upsertSceneThumbnail(task.sceneSnapshot.id, cdnInfo.url, imgBB);
        }
        if (task.outfitSnapshot?.id) {
            console.log(`💾 Upserting outfit thumbnail for ${task.outfitSnapshot.id}`);
            await persistenceService.upsertOutfitThumbnail(task.outfitSnapshot.id, cdnInfo.url, imgBB);
        }

        const shotName = `${task.shotSnapshot.role} - ${task.shotSnapshot.shot_type}`;
        const completedAt = new Date().toISOString();
        const generatedImgId = `img_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

        console.log(`💾 Saving generated image: ${generatedImgId}`);
        await persistenceService.saveGeneratedImage({
            id: generatedImgId,
            scene_id: task.sceneSnapshot.id,
            profile_id: task.profileSnapshot.id,
            shot_id: task.shotSnapshot.shot_id || null,
            shot_name: shotName,
            url: cdnInfo.url,
            created_at: completedAt,
            shot_bundle_id: null,
            outfit_id: task.outfitSnapshot.id || null,
            imgBB: imgBB
        });

        await persistenceService.savePromptsUsage(generatedImgId, result.prompts);

        await persistenceService.logUsage({
            tracking_id: tId,
            time_created: startTime,
            time_done: completedAt,
            status: 'success',
            scene_id: task.sceneSnapshot.id,
            shot_name: shotName,
            profile_id: task.profileSnapshot.id
        });

        await persistenceService.completeTask(task.id);

        processedCount++;
        console.log(`✅ Task Completed: ${task.id}. Total Processed: ${processedCount}`);

    } catch (error: any) {
        console.error(`❌ Task Failed: ${task.id}`, error.message);

        // Fail task in persistence
        await persistenceService.failTask(task.id, error.message);

        // Log failure usage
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

        if (error.message.includes('429') || error.message.toLowerCase().includes('quota')) {
            console.error(`⛔ QUOTA EXCEEDED. Waiting ${QUOTA_WAIT_TIME / 60000} minutes before next check...`);
            await new Promise(r => setTimeout(r, QUOTA_WAIT_TIME));
        }
    } finally {
        isProcessing = false;
        console.log(`⏳ Waiting ${GENERATION_DELAY / 1000}s before next task...`);
        setTimeout(runLoop, GENERATION_DELAY);
    }
}

async function runLoop() {
    if (isProcessing) return;

    try {
        const meta = await persistenceService.getQueueMetadata();
        const serverVersion = meta?.version || 0;

        if (serverVersion !== lastVersion) {
            console.log(`🔄 Queue updated: v${lastVersion} → v${serverVersion}`);
            lastVersion = serverVersion;

            const queue = await persistenceService.loadQueue();
            const pending = queue.find((t: any) => t.status === 'pending');

            if (pending) {
                console.log(`🎯 Found pending task: ${pending.id}`);
                const claimed = await persistenceService.claimTask(pending.id, WORKER_ID);
                if (claimed) {
                    await processTask(pending);
                    return; // processTask handles the next loop
                } else {
                    console.log(`⚠️ Failed to claim task ${pending.id}`);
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
