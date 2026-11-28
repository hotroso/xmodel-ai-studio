// @google/genai used to call Gemini models.
import { GoogleGenAI, HarmCategory, HarmBlockThreshold } from "@google/genai";
import { AspectRatio, CharacterProfile, GeneratedResultDto, Outfit, Scene, Shot, getXImageUrl } from "../types";
import { buildSystemInstruction, buildUserPrompt } from "@/utils/PromptHelper";
import {resolveUrlToBase64} from "@/utils/ImageHelper.ts";

export interface GenerationOptions {
    character: CharacterProfile;
    scene: Scene;
    creatorName?: string;
    shot: Shot | null;
    outfit: Outfit | null; // if outfit null, using default outfit of character
}

export class GeminiService {
    constructor() {
    }

    async generateImage(options: GenerationOptions, aspectRatio: AspectRatio = "9:16"): Promise<GeneratedResultDto> {
        const { character, scene, creatorName = "Studio Creator", shot, outfit } = options;
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || process.env.API_KEY });

        const systemInstruction = buildSystemInstruction(character, creatorName, outfit);
        const userPrompt = buildUserPrompt(character, scene, shot, outfit);

        try {
            const parts: any[] = [];

            // 1. Ảnh tham chiếu nhân vật (Face/Body)
            if (character.referenceImage && scene.id !== "temp_identity") {
                const charBase64 = character.referenceImage.split(',')[1] || character.referenceImage;
                if (charBase64 && charBase64.length > 100) {
                    parts.push({
                        inlineData: { data: charBase64, mimeType: 'image/png' }
                    });
                    parts.push({ text: "REFERENCE IMAGE 1: THIS IS THE CHARACTER'S FACE AND IDENTITY." });
                }
            }

            // 2. Ảnh tham chiếu trang phục (Nếu có)
            const outfitImage = await resolveUrlToBase64(getXImageUrl(outfit?.image));
            if (outfitImage) {
                let outfitBase64 = outfitImage.imgBase64;
                let mimeType = outfitImage.mimeType;

                if (outfitBase64 && outfitBase64.length > 100) {
                    parts.push({
                        inlineData: { data: outfitBase64, mimeType: mimeType }
                    });
                    parts.push({ text: "REFERENCE IMAGE 2: THIS IS THE EXACT OUTFIT THE CHARACTER MUST WEAR." });
                }
            }

            // 3. Ảnh tham chiếu bối cảnh (Nếu có)
            const sceneImage = await resolveUrlToBase64(getXImageUrl(scene?.image));
            if (sceneImage) {
                let sceneBase64 = sceneImage.imgBase64;
                let mimeType = sceneImage.mimeType;

                if (sceneBase64 && sceneBase64.length > 100) {
                    parts.push({
                        inlineData: { data: sceneBase64, mimeType: mimeType }
                    });
                    parts.push({ text: "REFERENCE IMAGE 3: THIS IS THE EXACT BACKGROUND/SCENE WHERE THE CHARACTER IS IN." });
                }
            }

            // 4. Prompt văn bản
            parts.push({ text: userPrompt });
            const req = {
                    model: 'gemini-2.5-flash-image',
                contents: { parts },
                config: {
                    systemInstruction: systemInstruction,
                    imageConfig: { aspectRatio: aspectRatio },
                    safetySettings: [
                        { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
                        { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
                        {
                            category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
                            threshold: HarmBlockThreshold.BLOCK_NONE
                        },
                        {
                            category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
                            threshold: HarmBlockThreshold.BLOCK_NONE
                        }
                    ]
                }
            };

            const response = await ai.models.generateContent(req);

            let imageUrl = "";
            if (response.candidates?.[0]?.content?.parts) {
                for (const part of response.candidates[0].content.parts) {
                    if (part.inlineData) {
                        imageUrl = `data:image/png;base64,${part.inlineData.data}`;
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
