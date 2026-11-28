// @google/genai used to call Gemini models.
import { GoogleGenAI, HarmCategory, HarmBlockThreshold } from "@google/genai";
import { CharacterProfile, Outfit, Scene, Shot, getXImageUrl } from "../types";
import { GEMINI_MODEL } from "../config";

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

    /**
     * System Instruction - Thiết lập luật cho AI về cả Nhân vật và Trang phục.
     */
    private buildSystemInstruction(character: CharacterProfile, creatorName: string, outfit: Outfit | null): string {
        // Construct detailed face description
        const faceDesc = [
            `Shape: ${character.face.shape}`,
            `Eyes: ${character.face.eyes}`,
            `Eyebrows: ${character.face.eyebrows}`,
            `Nose: ${character.face.nose}`,
            `Lips: ${character.face.lips}`,
            `Cheekbones: ${character.face.cheekbones}`,
            `Skin: ${character.face.skin}`,
            `Distinguishing Features: ${character.face.features}`
        ].join('\n- ');

        // Construct personality vibe
        const personalityVibe = `Vibe/Expression Context: ${character.personality.tone}. Traits: ${character.personality.traits.join(", ")}.`;

        return `
YOU ARE A HIGH-END CINEMATOGRAPHER & PORTRAIT EXPERT working for "${creatorName}". 
YOUR MISSION: Generate photos of the EXACT SAME PERSON named "${character.name}" wearing the EXACT SAME OUTFIT in every single request.

CHARACTER CORE IDENTITY (INVARIANT):
- Ethnicity: ${character.ethnicity}
- Age: ${character.age}
- Hair: ${character.hair}
- Body: ${character.body.type}, ${character.body.build}, Height: ${character.body.height}, Posture: ${character.body.posture}
- Background Info: ${character.background.occupation} from ${character.background.hometown}.

DETAILED FACIAL FEATURES (MUST MATCH EXACTLY):
- ${faceDesc}

${personalityVibe}

${outfit !== null ?
                `OUTFIT PROTOCOL:
- You will be provided with an Outfit Reference Image.
- The character MUST wear the EXACT same clothing from that image.
- Pay attention to colors, patterns, textures, and fit.`
                :
                `OUTFIT PROTOCOL:
- Follow the description provided in the scenario. Use character's base style if not specified.
- Base Style: Top: ${character.base_outfit.top}, Bottom: ${character.base_outfit.bottom}, Accessories: ${character.base_outfit.accessories || "minimal"}`}

STRICT IDENTITY PROTOCOL:
1. Facial bone structure & features MUST match the description 100%.
2. HAIR style and color MUST match the "Hair" description unless specific styling is requested in the scene.
3. Consistency is key. Identity and Clothing MUST NOT CHANGE across different camera angles.
4. Quality: ${character.photography.quality || "8k resolution, photorealistic, natural skin textures"}.
`.trim();
    }

    private buildUserPrompt(character: CharacterProfile, scene: Scene, shot: Shot | null, outfit: Outfit | null): string {
        const action = scene.action;
        const setting = scene.setting;
        const outfitDesc = `${character.base_outfit.top} and ${character.base_outfit.bottom}. Accessories: ${character.base_outfit.accessories || "minimal"}`;

        // Incorporate character specific photography preference if not overridden by scene
        const lighting = scene.lighting || character.photography.lighting || "Natural";
        const composition = shot?.composition || scene.view || character.photography.composition || "Cinematic";

        const cameraSettings = shot ? `
[CAMERA CONFIGURATION]
- Shot Type: ${shot.shot_type}
- Angle: ${shot.camera_angle}
- Lens Focus: ${shot.focus}
- Composition: ${composition}
- Lighting: ${lighting}
`.trim() : `[CAMERA CONFIGURATION]\n- View/Composition: ${composition}\n- Lighting: ${lighting}`;

        return `
[SCENE DESCRIPTION]
Character "${character.name}" is ${action}.
Expression/Mood: Reflects her ${character.personality.tone} nature.
${outfit !== null ? "[IDENTITY & OUTFIT] Refer to the attached images for the character's face and the specific clothing to wear." : `[OUTFIT DESCRIPTION] ${outfitDesc}`}
Environment: ${setting}.
Props: ${scene.props || "none"}.

${cameraSettings}

[INSTRUCTION]
Synthesize the character's unique facial features, hair, and the specified outfit into this scene and camera configuration. Ensure the skin texture and lighting match the high-quality photography standards.
`.trim();
    }

    async generateImage(options: GenerationOptions): Promise<string> {
        const { character, scene, creatorName = "Studio Creator", shot, outfit } = options;
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

        const systemInstruction = this.buildSystemInstruction(character, creatorName, outfit);
        const userPrompt = this.buildUserPrompt(character, scene, shot, outfit);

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
            const outfitUrl = getXImageUrl(outfit?.image);
            if (outfitUrl) {
                const outfitBase64 = outfitUrl.split(',')[1] || outfitUrl;
                if (outfitBase64 && outfitBase64.length > 100) {
                    parts.push({
                        inlineData: { data: outfitBase64, mimeType: 'image/png' }
                    });
                    parts.push({ text: "REFERENCE IMAGE 2: THIS IS THE EXACT OUTFIT THE CHARACTER MUST WEAR." });
                }
            }

            // 3. Prompt văn bản
            parts.push({ text: userPrompt });

            const response = await ai.models.generateContent({
                model: GEMINI_MODEL,
                contents: [{ role: 'user', parts }],
                config: {
                    responseModalities: ['IMAGE'],
                    systemInstruction: systemInstruction,
                    imageConfig: { aspectRatio: "3:4" },
                    safetySettings: [
                        { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
                        { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
                        { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
                        { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE }
                    ]
                }
            });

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
            return imageUrl;
        } catch (error: any) {
            console.error("Gemini Generation Error:", error);
            throw new Error(`API Error: ${error.message || "Unknown error"}`);
        }
    }
}

export const geminiService = new GeminiService();
