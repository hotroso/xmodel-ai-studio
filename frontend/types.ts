
export interface CharacterFace {
  shape: string;
  eyes: string;
  eyebrows: string;
  nose: string;
  lips: string;
  skin: string;
  cheekbones: string;
  features: string;
}

export interface CharacterBody {
  type: string;
  height: string;
  build: string;
  posture: string;
}

export interface CharacterBackground {
  hometown: string;
  occupation: string;
  education: string;
  family: string;
}

export interface CharacterPersonality {
  traits: string[];
  mbti: string;
  tone: string;
}

export interface CharacterProfile {
  id: string;
  name: string;
  ethnicity: string;
  age: string;
  face: CharacterFace;
  hair: string;
  body: CharacterBody;
  personality: CharacterPersonality;
  background: CharacterBackground;
  base_outfit: {
    top: string;
    bottom: string;
    accessories: string;
  };
  photography: {
    quality: string;
    lighting: string;
    composition: string;
  };
  core_identity_prompt: string;
  referenceImage?: string | null;
}

export interface Shot {
  shot_id: string;
  role: string;
  shot_type: string;
  camera_angle: string;
  composition: string;
  focus: string;
}

export interface ShotBundle {
  id: string;
  name: string;
  description: string;
  shots: Shot[];
}

export interface Scene {
  id: string;
  name: string;
  action: string;
  setting: string;
  view?: string;
  props?: string | null;
  lighting?: string;
  outfit_changes?: string;
  shots?: Shot[];
  shot_bundle_id?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface GeneratedImage {
  id: string;
  scene_id: string;
  profile_id: string;
  shot_id: string | null;
  shot_name: string;
  url: string;
  created_at: string;
}

export interface QueueItem {
  id: string; // Add unique ID for granular queue management
  sceneId: string;
  profileId: string;
  shot?: Shot;
}

export interface GenerationState {
  isGenerating: boolean;
  isPaused: boolean; // Thêm trạng thái tạm dừng
  currentSceneId: string | null;
  queue: QueueItem[];
  error: string | null;
}
