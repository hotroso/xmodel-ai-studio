import BackendAPI from "./backendAPI";

import { API_URL, API_KEY, SCHEMA } from "../config";
import { CDNImage, ProcessedImage } from "@/types";

console.log('🔧 SCHEMA:', SCHEMA);

const api = new BackendAPI(API_URL, API_KEY, SCHEMA);

async function processBase64Image(base64Data: string, createBlob: true): Promise<ProcessedImage & { blob: Blob }>;

async function processBase64Image(base64Data: string, createBlob?: false): Promise<ProcessedImage & { blob: null }>;

async function processBase64Image(base64Data: string, createBlob: boolean = false): Promise<ProcessedImage> {
    // 1. Extract mime type
    const mimeMatch = base64Data.match(/^data:(image\/\w+);base64,/);
    const mimeType = mimeMatch ? mimeMatch[1] : "image/png";
    const ext = mimeType.split("/")[1] || "png";

    // 2. Remove prefix
    const base64Clean = base64Data.replace(/^data:image\/\w+;base64,/, "");

    // 3. Convert base64 → Uint8Array (optimized)
    const uint8Array = typeof Buffer !== 'undefined'
        ? Uint8Array.from(Buffer.from(base64Clean, 'base64'))
        : Uint8Array.from(atob(base64Clean), c => c.charCodeAt(0));

    // 4. Hash (SHA-256 native, fast & secure)
    let hash = "";
    const cryptoObj = typeof crypto !== "undefined" ? crypto : (typeof globalThis !== 'undefined' ? globalThis.crypto : null);

    if (cryptoObj && cryptoObj.subtle) {
        try {
            const hashBuffer = await crypto.subtle.digest("SHA-256", uint8Array);
            const hashArray = Array.from(new Uint8Array(hashBuffer));
            hash = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
        } catch (e) {
            console.warn("Crypto digest failed, using fallback hash", e);
            hash = "fallback_" + Math.random().toString(36).substring(2, 15);
        }
    } else {
        // Fallback for non-secure contexts (HTTP/IP)
        hash = "no_crypto_" + Math.random().toString(36).substring(2, 15);
    }

    // 5. Create Blob
    let blob = null;
    if (createBlob) {
        blob = new Blob([uint8Array], { type: mimeType });
    }

    return {
        hash,
        uint8Array,
        blob: blob,
        mimeType,
        ext,
    };
}

export const storageService = {
    /**
     * Uploads a Base64 image string to the backend CDN.
     * @param base64Data The base64 string (can include 'data:image/png;base64,' prefix or not)
     * @param folderPath Optional folder path (not used by backend, kept for compatibility)
     * @returns The public CDN URL of the uploaded image.
     */
    async uploadImage(base64Data: string, folderPath: string = ""): Promise<CDNImage> {
        try {
            // 1. Clean Base64 string
            const processed = await storageService.processBase64Image(base64Data, true);
            const fileName = `upload_${Date.now()}.${processed.ext}`;
            // 4. Upload using BackendAPI
            const data = await api.uploadImage(processed.blob, fileName);

            // Backend returns: { id, filename, size, url }
            // url is the full CDN URL: http://localhost:8081/images/ab/cd/hash.jpg
            return {
                id: data.id,
                filename: data.filename,
                size: data.size,
                url: data.url,
                imgInfo: processed
            };

        } catch (error) {
            console.error("Storage Upload Error:", error);
            throw error;
        }
    },

    /**
     * Uploads a Base64 image string to ImgBB.
     * @param base64Data The base64 string
     * @returns The public URL of the uploaded image or null if failed.
     */
    async uploadImageBB(base64Data: string): Promise<string | null> {
        try {
            const apiKey = process.env.IMG_BB_KEY;
            if (!apiKey) {
                console.warn("⚠️ IMG_BB_KEY is not set in environment variables");
                return null;
            }

            // Remove prefix if exists
            const base64Clean = base64Data.replace(/^data:image\/\w+;base64,/, "");

            const body = new URLSearchParams();
            body.append("key", apiKey);
            body.append("image", base64Clean);

            const response = await fetch("https://api.imgbb.com/1/upload", {
                method: "POST",
                body: body
            });

            if (!response.ok) {
                console.error(`ImgBB Upload Failed: HTTP ${response.status} - ${await response.text()}`);
                return null;
            }

            const data = await response.json();
            if (data && data.success && data.data && data.data.url) {
                return data.data.url;
            }

            return null;
        } catch (error) {
            console.error("Storage uploadImageBB Error:", error);
            return null;
        }
    },

    processBase64Image
};
