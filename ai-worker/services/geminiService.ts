// @google/genai used to call Gemini models.
import { GoogleGenAI, HarmCategory, HarmBlockThreshold } from "@google/genai";
import { AspectRatio, CharacterProfile, GeneratedResultDto, Outfit, Scene, Shot, getXImageUrl } from "../types";
import { buildSystemInstruction, buildUserPrompt } from "@/utils/PromptHelper";
import { resolveUrlToBase64 } from "@/utils/ImageHelper.ts";
import { GEMINI_API_KEYS, GEMINI_MODEL, GEMINI_IMAGE_SIZE, GEMINI_SAFETY_THRESHOLD, DEFAULT_ASPECT_RATIO } from "../config";

export interface GenerationOptions {
    character: CharacterProfile;
    scene: Scene;
    creatorName?: string;
    shot: Shot | null;
    outfit: Outfit | null; // if outfit null, using default outfit of character
}

const THRESHOLD_MAP: Record<string, HarmBlockThreshold> = {
    BLOCK_NONE: HarmBlockThreshold.BLOCK_NONE,
    BLOCK_ONLY_HIGH: HarmBlockThreshold.BLOCK_ONLY_HIGH,
    BLOCK_MEDIUM_AND_ABOVE: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
    BLOCK_LOW_AND_ABOVE: HarmBlockThreshold.BLOCK_LOW_AND_ABOVE,
};

export class GeminiService {
    private keys: string[];
    private keyIndex = 0;
    private exhaustedIndices = new Set<number>();

    constructor() {
        this.keys = [...GEMINI_API_KEYS];
    }

    getKeyCount(): number {
        return this.keys.length;
    }

    getCurrentKeyIndex(): number {
        return this.keyIndex;
    }

    /**
     * Marks the current key as quota-exhausted and rotates to the next available key.
     * Returns true if another fresh key is available, false if all keys are exhausted.
     */
    rotateOnQuota(): boolean {
        if (this.keys.length <= 1) return false;
        this.exhaustedIndices.add(this.keyIndex);
        if (this.exhaustedIndices.size >= this.keys.length) {
            return false;
        }
        for (let step = 1; step <= this.keys.length; step++) {
            const candidate = (this.keyIndex + step) % this.keys.length;
            if (!this.exhaustedIndices.has(candidate)) {
                this.keyIndex = candidate;
                console.log(`🔄 Rotated Gemini API key -> #${this.keyIndex + 1}/${this.keys.length}`);
                return true;
            }
        }
        return false;
    }

    resetExhaustedKeys(): void {
        this.exhaustedIndices.clear();
        this.keyIndex = 0;
    }

    private getActiveApiKey(): string {
        const key = this.keys[this.keyIndex] || process.env.GEMINI_API_KEY || process.env.API_KEY || "";
        if (!key) {
            throw new Error("GEMINI_API_KEY (or GEMINI_API_KEYS) is not configured.");
        }
        return key;
    }

    async generateImage(options: GenerationOptions, aspectRatio: AspectRatio = DEFAULT_ASPECT_RATIO): Promise<GeneratedResultDto> {
        const { character, scene, creatorName = "Studio Creator", shot, outfit } = options;
        const ai = new GoogleGenAI({ apiKey: this.getActiveApiKey() });

        const systemInstruction = buildSystemInstruction(character, creatorName, outfit);
        const userPrompt = buildUserPrompt(character, scene, shot, outfit);
        const safetyThreshold = THRESHOLD_MAP[GEMINI_SAFETY_THRESHOLD] ?? HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE;

        try {
            const parts: any[] = [];

            // 1. Reference Image 1: Character Face/Body Identity
            if (character.referenceImage && scene.id !== "temp_identity") {
                const charBase64 = character.referenceImage.split(',')[1] || character.referenceImage;
                if (charBase64 && charBase64.length > 100) {
                    parts.push({
                        inlineData: { data: charBase64, mimeType: 'image/png' }
                    });
                    parts.push({ text: "REFERENCE IMAGE 1: THIS IS THE CHARACTER'S FACE AND IDENTITY." });
                }
            }

            // 2. Reference Image 2: Outfit (if enabled)
            const outfitUrl = getXImageUrl(outfit?.image);
            const outfitImage = outfitUrl ? await resolveUrlToBase64(outfitUrl) : null;
            if (outfitImage) {
                const { imgBase64: outfitBase64, mimeType } = outfitImage;
                if (outfitBase64 && outfitBase64.length > 100) {
                    parts.push({
                        inlineData: { data: outfitBase64, mimeType }
                    });
                    parts.push({ text: "REFERENCE IMAGE 2: THIS IS THE EXACT OUTFIT THE CHARACTER MUST WEAR." });
                }
            }

            // 3. Reference Image 3: Scene Background (if enabled)
            const sceneUrl = getXImageUrl(scene?.image);
            const sceneImage = sceneUrl ? await resolveUrlToBase64(sceneUrl) : null;
            if (sceneImage) {
                const { imgBase64: sceneBase64, mimeType } = sceneImage;
                if (sceneBase64 && sceneBase64.length > 100) {
                    parts.push({
                        inlineData: { data: sceneBase64, mimeType }
                    });
                    parts.push({ text: "REFERENCE IMAGE 3: THIS IS THE EXACT BACKGROUND/SCENE WHERE THE CHARACTER IS IN." });
                }
            }

            // 4. Text prompt
            parts.push({ text: userPrompt });
            const imageConfig: Record<string, string> = { aspectRatio };
            if (GEMINI_IMAGE_SIZE) {
                imageConfig.imageSize = GEMINI_IMAGE_SIZE;
            }

            const req = {
                model: GEMINI_MODEL,
                contents: [{ role: 'user', parts }],
                config: {
                    responseModalities: ['IMAGE'],
                    systemInstruction,
                    imageConfig,
                    safetySettings: [
                        { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: safetyThreshold },
                        { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: safetyThreshold },
                        { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: safetyThreshold },
                        { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: safetyThreshold },
                    ]
                }
            };

            const response = await ai.models.generateContent(req);

            let imageUrl = "";
            if (response.candidates?.[0]?.content?.parts) {
                for (const part of response.candidates[0].content.parts as any[]) {
                    if (part.thought) continue;
                    if (part.inlineData?.data) {
                        const mime = part.inlineData.mimeType || 'image/png';
                        imageUrl = `data:${mime};base64,${part.inlineData.data}`;
                        break;
                    }
                }
            }

            if (!imageUrl) throw new Error("Gemini did not return image data.");
            return {
                prompts: req,
                base64Img: imageUrl
            };
        } catch (error: any) {
            console.error("Gemini Generation Error:", error);
            throw new Error(`API Error: ${error.message || "Unknown error"}`);
        }
    }
}

export const geminiService = new GeminiService();
