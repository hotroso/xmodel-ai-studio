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
  referenceImageHash?: string | null;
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
  tags?: string[];
  description: string;
  shots: Shot[];
}

export interface XImg {
  isDisabled: boolean;
  url: string;
}

export interface Category {
  id: string;
  name: string;
  tags?: string[];
  created_at?: string;
}

export interface Outfit {
  id: string;
  name: string;
  description: string;
  outfit_override?: string;
  tags: string[];
  image?: XImg;
  thumbnailUrl?: string;
}

export interface Scene {
  id: string;
  name: string;
  action: string;
  setting: string;
  view?: string;
  props?: string | null;
  lighting?: string;
  categoryId?: string;
  outfit_changes?: string;
  image?: XImg;
  shots?: Shot[];
  shot_bundle_id?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface WorkflowConfig {
  id: string;
  name: string;
  description?: string;
  nodes: any[];
  edges: any[];
  updated_at?: string;
}

export interface TrackingLog {
  id?: string;
  tracking_id: string;
  time_created: string;
  time_done?: string;
  status: 'success' | 'failed';
  scene_id: string;
  shot_name: string;
  profile_id: string;
  error_message?: string;
  date_of?: string;
}

export interface GeneratedImage {
  id: string;
  scene_id: string;
  profile_id: string;
  shot_id: string | null;
  shot_name: string;
  url: string;
  outfit_id?: string | null;
  created_at: string;
}

export interface QueueItem {
  id: string;
  sceneId: string;
  profileId: string;
  shot?: Shot;
  status?: 'pending' | 'processing' | 'completed' | 'failed';
  created_at?: string;
  worker_id?: string;
  sceneSnapshot?: Scene;
  profileSnapshot?: CharacterProfile;
  shotSnapshot?: Shot;
  outfitSnapshot?: Outfit | null;
}

export interface GenerationState {
  isGenerating: boolean;
  isPaused: boolean;
  currentSceneId: string | null;
  queue: QueueItem[];
  error: string | null;
}
