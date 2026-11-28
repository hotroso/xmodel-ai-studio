
import { CharacterProfile, Scene } from './types';

export const INITIAL_CHARACTER: CharacterProfile = {
  id: "char_default",
  name: "Linh Trang",
  ethnicity: "Vietnamese (Strictly Northern Vietnamese Kinh, Southeast Asian traits only)",
  age: "23 years old",
  face: {
    shape: "soft rounded oval with noticeably full cheeks, gentle rounded jawline (no sharp V-line)",
    eyes: "medium-wide dark brown eyes, natural double eyelids, soft rounded shape, warm expression",
    eyebrows: "naturally arched, medium thickness, dark brown",
    nose: "straight low-to-medium bridge, softly rounded button tip (typical Vietnamese nose, wider than East Asian)",
    lips: "natural, full rose-pink, medium to slightly full",
    skin: "warm light-medium tan with golden undertone, natural glow (not pale white)",
    cheekbones: "soft and gently prominent, not sharp",
    features: "small mole near left eye, youthful Southeast Asian facial structure"
  },
  hair: "long, straight, jet black, silky, reaching lower back",
  body: {
    type: "fit and toned, athletic build with feminine curves",
    height: "165cm",
    build: "slim waist, toned arms and legs, defined abs, proportionate figure",
    posture: "confident and natural"
  },
  personality: {
    traits: ["friendly", "energetic", "curious", "independent", "creative", "optimistic"],
    mbti: "ENFP",
    tone: "warm, casual, playful"
  },
  background: {
    hometown: "Hanoi, Vietnam",
    occupation: "Content Creator & Digital Marketing Specialist",
    education: "University graduate - Communications & Media",
    family: "middle-class family, close relationship with family"
  },
  base_outfit: {
    top: "fitted white short-sleeved t-shirt",
    bottom: "high-waisted muted olive leggings",
    accessories: ""
  },
  photography: {
    quality: "high-quality, ultra-realistic photo, 8k resolution, highly detailed skin texture",
    lighting: "natural daylight",
    composition: "cinematic composition"
  },
  core_identity_prompt: "A high-quality, realistic photo of Linh Trang, a 23-year-old Vietnamese woman from Hanoi. She has long, straight jet black hair reaching her lower back. Body: fit and toned athletic build with feminine curves, 165cm height, slim waist, toned arms and legs, defined abs. Face: soft rounded oval with noticeably full cheeks, gentle rounded jawline (no sharp V-line), warm light-medium tan skin with golden undertone (classic Northern Vietnamese), medium-wide dark brown eyes with natural double eyelids and soft rounded shape, naturally arched medium thickness dark brown eyebrows, low-to-medium nose bridge with softly rounded button tip (typical Vietnamese nose shape, wider and flatter), full natural rose-pink lips, soft gently prominent cheekbones, small mole near left eye. MUST avoid Chinese, Korean, Japanese, or any East Asian characteristics whatsoever. Strictly Vietnamese Southeast Asian facial structure only – no fox eyes, no pale white skin, no sharp angular bone structure, no K-pop idol look."
};

export const INITIAL_SCENES: Scene[] = [
  {
    id: "scene_01",
    name: "Scooter Roadside",
    action: "standing on a modern electric scooter",
    setting: "roadside in Vietnam, paved sidewalk, yellow road lines, blurred street-side shops in background",
    view: "side view",
    props: "modern, matte black and grey scooter",
    lighting: "bright natural daylight"
  },
  {
    id: "scene_03",
    name: "Cafe Moment",
    action: "sitting at a wooden table with a coffee cup",
    outfit_changes: "natural smile, casual blouse",
    setting: "trendy Vietnamese cafe with wooden tables and tropical plants in background",
    view: "front view",
    lighting: "soft indoor light"
  }
];

import { ShotBundle } from './types';

export const INITIAL_SHOT_BUNDLES: ShotBundle[] = [
  {
    id: "bundle_cinematic_portrait",
    name: "Portrait Series",
    description: "A series of emotive and high-quality portrait shots suitable for character introductions.",
    shots: [
      {
        shot_id: "shot_cp_1",
        role: "detail",
        shot_type: "Extreme Close-Up",
        camera_angle: "Eye-level",
        focus: "Eyes and facial expression",
        composition: "Center framed, very shallow depth of field (bokeh)"
      },
      {
        shot_id: "shot_cp_2",
        role: "main",
        shot_type: "Medium Headshot",
        camera_angle: "Slightly low angle",
        focus: "Upper body and face",
        composition: "Rule of thirds, subject looking slightly off-camera"
      },
      {
        shot_id: "shot_cp_3",
        role: "context",
        shot_type: "Full Body Portrait",
        camera_angle: "Eye-level",
        focus: "Full body pose and outfit",
        composition: "Centered, showcasing the character in the environment"
      }
    ]
  },
  {
    id: "bundle_dynamic_action",
    name: "Dynamic Action",
    description: "Shots designed to capture movement and energy.",
    shots: [
      {
        shot_id: "shot_da_1",
        role: "wide",
        shot_type: "Wide Action Shot",
        camera_angle: "Low angle",
        focus: "Full body in motion",
        composition: "Dynamic diagonal lines, motion blur background"
      },
      {
        shot_id: "shot_da_2",
        role: "action",
        shot_type: "Mid-Range Action",
        camera_angle: "High angle",
        focus: "Expression and immediate action",
        composition: "Tight framing, off-center"
      },
      {
        shot_id: "shot_da_3",
        role: "movement",
        shot_type: "Panning Shot (Motion Blur)",
        camera_angle: "Side profile",
        focus: "Movement direction",
        composition: "Subject sharp, background blurred by motion"
      }
    ]
  },
  {
    id: "bundle_atmospheric",
    name: "Atmospheric & Vibe",
    description: "Focus on setting, mood, and lighting interplay.",
    shots: [
      {
        shot_id: "shot_at_1",
        role: "establish",
        shot_type: "Wide Environmental Shot",
        camera_angle: "High angle / Drone view",
        focus: "Character in relation to vast environment",
        composition: "Wide expansive background, character small in frame"
      },
      {
        shot_id: "shot_at_2",
        role: "mood",
        shot_type: "Medium Shot",
        camera_angle: "Eye-level",
        focus: "Character interacting with lighting/props",
        composition: "Silhouette or rim-lighting emphasis"
      }
    ]
  },
  {
    id: "bundle_fashion_editorial",
    name: "Fashion Editorial",
    description: "Showcasing outfits and style with high-end magazine aesthetics.",
    shots: [
      {
        shot_id: "shot_fe_1",
        role: "outfit",
        shot_type: "Full Body Outfit",
        camera_angle: "Low angle",
        focus: "Outfit details and leg elongation",
        composition: "Clean background, powerful pose"
      },
      {
        shot_id: "shot_fe_2",
        role: "accessories",
        shot_type: "3/4 Body Shot",
        camera_angle: "Eye-level",
        focus: "Torso and accessories",
        composition: "Slightly tilted horizon for flair"
      },
      {
        shot_id: "shot_fe_3",
        role: "beauty",
        shot_type: "Beauty Portrait",
        camera_angle: "High angle",
        focus: "Makeup and upper garment details",
        composition: "looking up at camera"
      }
    ]
  }
];
