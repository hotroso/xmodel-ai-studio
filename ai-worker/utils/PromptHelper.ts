import { CharacterProfile, Outfit, Scene, Shot, getXImageUrl } from "@/types";


export const buildSystemOutfitOrDefault = (outfit: Outfit, character: CharacterProfile): string => {
    if (!outfit) {
        return `OUTFIT PROTOCOL:
- Follow the description provided in the scenario. Use character's base style if not specified.
- Base Style: Top: ${character.base_outfit.top}, Bottom: ${character.base_outfit.bottom}, Accessories: ${character.base_outfit.accessories || "minimal"}`;
    }

    if (getXImageUrl(outfit.image)) {
        return `OUTFIT PROTOCOL:
- You will be provided with an Outfit Reference Image.
- The character MUST wear the EXACT same clothing from that image.
- Pay attention to colors, patterns, textures, and fit.`;
    }
    return `OUTFIT PROTOCOL: ${outfit.outfit_override ?? outfit.description}`;
}

export const buildUserOutfitOrDefault = (character: CharacterProfile, outfit: Outfit | null) => {
    console.log("outfit will be use is", outfit?.name || "default");
    if (!outfit) {
        return `[OUTFIT DESCRIPTION] ${character.base_outfit.top} and ${character.base_outfit.bottom}. Accessories: ${character.base_outfit.accessories || "minimal"}`
    }
    if (getXImageUrl(outfit.image)) {
        return "[IDENTITY & OUTFIT] Refer to the attached images for the character's face and the specific clothing to wear.";
    }
    return `[OUTFIT DESCRIPTION] ${outfit.outfit_override ?? outfit.description}`
}


function buildSceneOrDefault(scene: Scene) {
    if (!scene) {
        return "";
    }
    if (getXImageUrl(scene?.image)) {
        return `[SCENE REFERENCE] Refer to the attached images for the exact background and setting.`;
    }
    return `Environment: ${scene.setting}.`
}


/**
 * System Instruction - Thiết lập luật cho AI về cả Nhân vật và Trang phục.
 */
export const buildSystemInstruction = (character: CharacterProfile, creatorName: string, outfit: Outfit | null): string => {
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

${buildSystemOutfitOrDefault(outfit, character)}

STRICT IDENTITY PROTOCOL:
1. Facial bone structure & features MUST match the description 100%.
2. HAIR style and color MUST match the "Hair" description unless specific styling is requested in the scene.
3. Consistency is key. Identity and Clothing MUST NOT CHANGE across different camera angles.
4. Quality: ${character.photography.quality || "8k resolution, photorealistic, natural skin textures"}.
`.trim();
}

export const buildUserPrompt = (character: CharacterProfile, scene: Scene, shot: Shot | null, outfit: Outfit | null): string => {
    const action = scene.action;
    const setting = scene.setting;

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
${buildUserOutfitOrDefault(character, outfit)}

${buildSceneOrDefault(scene)}

Props: ${scene.props || "none"}.

${cameraSettings}

[INSTRUCTION]
Synthesize the character's unique facial features, hair, and the specified outfit into this scene and camera configuration. Ensure the skin texture and lighting match the high-quality photography standards.
`.trim();
}
