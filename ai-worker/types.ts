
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
  thumbnailUrl?: string;
}

// XImg represents an image that can be disabled
export interface XImg {
  isDisabled: boolean;
  url: string;
}

/**
 * Returns the image URL if it is not disabled and has a valid URL.
 */
export const getXImageUrl = (img?: XImg): string | null => {
  if (img && img.url && !img.isDisabled) {
    return img.url;
  }
  return null;
};

export interface Scene {
  id: string;
  name: string;
  action: string;
  setting: string;
  view?: string;
  props?: string | null;
  lighting?: string;
  categoryId?: string; // Link to Category
  image?: XImg;
  thumbnailUrl?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Category {
  id: string;
  name: string;
  tags?: string[];
  created_at: string;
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

export interface SceneThumbnail {
  scene_id: string;
  url: string;
  imgBB?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface OutfitThumbnail {
  outfit_id: string;
  url: string;
  imgBB?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface GeneratedImage {
  id: string;
  scene_id: string;
  profile_id: string;
  shot_id: string | null;
  shot_name: string;
  url: string;
  created_at: string;
  createdAt?: string; //using for adapter with old data
  outfit_id?: string | null;
  shot_bundle_id?: string | null;
  imgBB?: string | null;
}

export interface QueueItem {
  id: string;
  shotSnapshot: Shot;
  sceneSnapshot: Scene;
  profileSnapshot: CharacterProfile;
  outfitSnapshot: Outfit;
  created_at: string;
  startedAt?: string;
  completedAt?: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  worker_id?: string;
  tracking_id?: string | null
}

export interface GenerationState {
  isGenerating: boolean;
  isPaused: boolean; // Thêm trạng thái tạm dừng
  currentSceneId: string | null;
  queue: QueueItem[];
  error: string | null;
}

export interface GeneratedResultDto {
  prompts: any,
  base64Img: string
}

export interface CDNImage {
  id: string,
  filename: string,
  size: string,
  url: string,
  imgInfo: ProcessedImage
}

export interface ProcessedImage {
  hash: string;
  uint8Array: Uint8Array;
  blob: Blob | null;
  mimeType: string;
  ext: string;
}

export type AspectRatio = "1:1" | "3:4" | "4:3" | "9:16" | "16:9";