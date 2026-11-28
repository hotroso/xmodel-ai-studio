
// @google/genai used to call Gemini models.
import { GoogleGenAI, HarmCategory, HarmBlockThreshold } from "@google/genai";
import { CharacterProfile, Scene } from "../types";

export interface GenerationOptions {
  character: CharacterProfile;
  scene: Scene;
  creatorName?: string;
  shot?: any;
  outfitImage?: string | null;
}

export class GeminiService {
  constructor() { }

  /**
   * System Instruction - Thiết lập luật cho AI về cả Nhân vật và Trang phục.
   */
  private buildSystemInstruction(character: CharacterProfile, creatorName: string, hasOutfitImage: boolean): string {
    return `
YOU ARE A HIGH-END CINEMATOGRAPHER working for "${creatorName}". 
YOUR MISSION: Generate photos of the EXACT SAME PERSON named "${character.name}" wearing the EXACT SAME OUTFIT in every single request.

CHARACTER CORE IDENTITY (INVARIANT):
- Face: ${character.face.shape}, ${character.face.eyes}, ${character.face.skin}, ${character.face.nose}.
- Features: ${character.face.features}.
- Body: ${character.body.type}, ${character.body.build}.
- Ethnicity: Strictly Vietnamese.

${hasOutfitImage ? 
`OUTFIT PROTOCOL:
- You will be provided with an Outfit Reference Image.
- The character MUST wear the EXACT same clothing from that image.
- Pay attention to colors, patterns, textures, and fit.` 
: 
`OUTFIT PROTOCOL:
- Follow the description provided in the scenario. Use character's base style if not specified.`}

STRICT IDENTITY PROTOCOL:
1. Facial bone structure MUST match the provided character reference image 100%.
2. Consistency is key. Identity and Clothing MUST NOT CHANGE across different camera angles.
3. Quality: 8k resolution, photorealistic, natural skin textures.
`.trim();
  }

  private buildUserPrompt(character: CharacterProfile, scene: Scene, shot?: any, hasOutfitImage?: boolean): string {
    const action = scene.action;
    const setting = scene.setting;
    const outfitDesc = scene.outfit_changes || `${character.base_outfit.top} and ${character.base_outfit.bottom}`;
    
    const cameraSettings = shot ? `
[CAMERA CONFIGURATION]
- Shot Type: ${shot.shot_type}
- Angle: ${shot.camera_angle}
- Lens Focus: ${shot.focus}
- Composition: ${shot.composition}
`.trim() : `[CAMERA CONFIGURATION]\n- View: ${scene.view || "Eye-level"}\n- Lighting: ${scene.lighting || "Natural"}`;

    return `
[SCENE DESCRIPTION]
Character "${character.name}" is ${action}.
${hasOutfitImage ? "[IDENTITY & OUTFIT] Refer to the attached images for the character's face and the specific clothing to wear." : `[OUTFIT DESCRIPTION] ${outfitDesc}`}
Environment: ${setting}.
Props: ${scene.props || "none"}.

${cameraSettings}

[INSTRUCTION]
Synthesize the character's unique facial features and the specified outfit into this scene and camera configuration. Maintain 8k realism and natural textures.
`.trim();
  }

  async generateImage(options: GenerationOptions): Promise<string> {
    const { character, scene, creatorName = "Studio Creator", shot, outfitImage } = options;
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const systemInstruction = this.buildSystemInstruction(character, creatorName, !!outfitImage);
    const userPrompt = this.buildUserPrompt(character, scene, shot, !!outfitImage);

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
      if (outfitImage) {
        const outfitBase64 = outfitImage.split(',')[1] || outfitImage;
        if (outfitBase64 && outfitBase64.length > 100) {
          parts.push({
            inlineData: { data: outfitBase64, mimeType: 'image/png' }
          });
          parts.push({ text: "REFERENCE IMAGE 2: THIS IS THE EXACT OUTFIT THE CHARACTER MUST WEAR." });
        }
      }

      // 3. Prompt văn bản
      parts.push({ text: userPrompt });

      const model = import.meta.env.VITE_GEMINI_MODEL || 'gemini-3.1-flash-image';
      const response = await ai.models.generateContent({
        model,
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
