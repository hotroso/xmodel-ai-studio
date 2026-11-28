require('dotenv').config();
const { connectDb, getDb, closeDb } = require('./db');

const SCHEMA = process.env.SEED_SCHEMA || 'default';

async function upsertById(collection, doc) {
  const db = getDb();
  await db.collection(collection).updateOne(
    { _id: doc._id, _schema: SCHEMA },
    { $setOnInsert: { ...doc, _schema: SCHEMA, _created_at: new Date().toISOString() } },
    { upsert: true }
  );
}

async function seed() {
  await connectDb();
  console.log(`🌱 Seeding demo data into schema "${SCHEMA}"...`);

  // 1. Demo Character Profile
  const demoProfile = {
    id: 'profile_demo_01',
    name: 'Linh (Demo Actor)',
    ethnicity: 'Vietnamese',
    age: '24',
    face: {
      shape: 'Soft oval face with natural jawline',
      eyes: 'Warm dark brown almond eyes',
      eyebrows: 'Natural softly arched dark brows',
      nose: 'Balanced medium bridge with soft tip',
      lips: 'Natural rose-tinted full lips',
      skin: 'Warm light-medium skin with natural texture',
      cheekbones: 'Soft gently defined cheekbones',
      features: 'Friendly natural smile',
    },
    hair: 'Long straight dark brown hair with soft curtain bangs',
    body: {
      type: 'Athletic slim',
      height: '165cm',
      build: 'Balanced toned build',
      posture: 'Confident and relaxed',
    },
    personality: {
      traits: ['Warm', 'Confident', 'Expressive'],
      mbti: 'ENFJ',
      tone: 'Bright and approachable',
    },
    background: {
      hometown: 'Hanoi',
      occupation: 'Creative Photographer',
      education: 'Visual Arts',
      family: 'Close-knit family',
    },
    base_outfit: {
      top: 'Minimalist white linen shirt',
      bottom: 'High-waisted beige trousers',
      accessories: 'Delicate silver watch',
    },
    photography: {
      quality: '8k photorealistic, natural skin texture, film grain',
      lighting: 'Soft golden hour daylight',
      composition: 'Cinematic shallow depth of field',
    },
    core_identity_prompt: 'Vietnamese woman in her mid-20s with warm dark brown eyes, long dark brown hair, natural skin texture, athletic slim build.',
    referenceImage: null,
  };

  await upsertById('profiles', { _id: demoProfile.id, id: demoProfile.id, data: demoProfile });

  // 2. Demo Categories
  const categories = [
    { _id: 'cat_lifestyle', id: 'cat_lifestyle', name: 'Lifestyle & Urban', tags: ['street', 'cafe', 'daily'] },
    { _id: 'cat_studio', id: 'cat_studio', name: 'Editorial Studio', tags: ['portrait', 'fashion', 'minimal'] },
  ];
  for (const cat of categories) await upsertById('categories', cat);

  // 3. Demo Outfits
  const outfits = [
    {
      _id: 'outfit_casual_linen',
      id: 'outfit_casual_linen',
      name: 'Minimalist Linen Set',
      description: 'Crisp white oversized linen button-up shirt paired with high-waisted tailored sand trousers and minimalist leather sandals.',
      tags: ['casual', 'summer', 'minimal'],
    },
    {
      _id: 'outfit_street_denim',
      id: 'outfit_street_denim',
      name: 'Urban Denim Jacket',
      description: 'Cropped vintage washed denim jacket over a charcoal ribbed tank top with relaxed wide-leg jeans.',
      tags: ['street', 'urban', 'casual'],
    },
  ];
  for (const outfit of outfits) await upsertById('outfits', outfit);

  // 4. Demo Shot Bundle
  const shotBundle = {
    _id: 'bundle_editorial_3',
    id: 'bundle_editorial_3',
    name: 'Editorial 3-Shot Pack',
    description: 'Essential establishing, medium portrait, and close-up angles',
    tags: ['editorial', 'starter'],
    shots: [
      {
        shot_id: 'shot_full',
        role: 'Establishing',
        shot_type: 'Full-body shot',
        camera_angle: 'Eye-level 35mm',
        composition: 'Rule of thirds with environmental context',
        focus: 'Sharp subject, soft background',
      },
      {
        shot_id: 'shot_medium',
        role: 'Hero Portrait',
        shot_type: 'Medium waist-up shot',
        camera_angle: 'Slight three-quarter angle 50mm',
        composition: 'Centered portrait framing',
        focus: 'Eyes and outfit texture',
      },
      {
        shot_id: 'shot_closeup',
        role: 'Detail Close-up',
        shot_type: 'Close-up head & shoulders',
        camera_angle: '85mm portrait lens',
        composition: 'Tight editorial crop',
        focus: 'Eyes and natural skin texture, creamy bokeh',
      },
    ],
  };
  await upsertById('shot_bundles', shotBundle);

  // 5. Demo Scenes
  const scenes = [
    {
      _id: 'scene_demo_cafe',
      id: 'scene_demo_cafe',
      name: 'Morning Sunlit Cafe',
      action: 'sitting by a wooden window table holding a ceramic pour-over coffee cup, looking warmly toward camera',
      setting: 'cozy minimalist specialty coffee shop with warm wood interior, indoor plants, and soft morning sunlight streaming through glass windows',
      view: 'medium three-quarter view',
      props: 'ceramic coffee cup, open notebook',
      lighting: 'warm morning sunlight with soft shadows',
      categoryId: 'cat_lifestyle',
      shots: shotBundle.shots,
    },
    {
      _id: 'scene_demo_studio',
      id: 'scene_demo_studio',
      name: 'Minimalist Editorial Studio',
      action: 'standing naturally with relaxed posture, slight candid smile',
      setting: 'clean cyclorama photo studio with warm off-white backdrop and subtle architectural shadow lines',
      view: 'eye-level editorial view',
      props: 'wooden studio stool',
      lighting: 'soft diffused key light with gentle rim light',
      categoryId: 'cat_studio',
      shots: shotBundle.shots,
    },
  ];
  for (const scene of scenes) await upsertById('scenes', scene);

  // 6. Demo ReactFlow Workflow
  const workflow = {
    _id: 'wf_demo_editorial',
    id: 'wf_demo_editorial',
    name: 'Editorial Starter Workflow',
    description: 'Links demo character, minimalist linen outfit, sunlit cafe scene, and 3-shot bundle',
    nodes: [
      { id: 'n_profile', type: 'default', position: { x: 40, y: 120 }, data: { label: 'Actor: Linh (Demo Actor)', entityType: 'profile', entityId: 'profile_demo_01' } },
      { id: 'n_outfit', type: 'default', position: { x: 300, y: 40 }, data: { label: 'Outfit: Minimalist Linen Set', entityType: 'outfit', entityId: 'outfit_casual_linen' } },
      { id: 'n_scene', type: 'default', position: { x: 300, y: 200 }, data: { label: 'Scene: Morning Sunlit Cafe', entityType: 'scene', entityId: 'scene_demo_cafe' } },
      { id: 'n_bundle', type: 'default', position: { x: 580, y: 120 }, data: { label: 'Bundle: Editorial 3-Shot Pack', entityType: 'bundle', entityId: 'bundle_editorial_3' } },
    ],
    edges: [
      { id: 'e1', source: 'n_profile', target: 'n_outfit', animated: true },
      { id: 'e2', source: 'n_profile', target: 'n_scene', animated: true },
      { id: 'e3', source: 'n_outfit', target: 'n_bundle', animated: true },
      { id: 'e4', source: 'n_scene', target: 'n_bundle', animated: true },
    ],
    updated_at: new Date().toISOString(),
  };
  await upsertById('config_workflows', workflow);

  await upsertById('queue_metadata', { _id: 'queue_meta', id: 'queue_meta', version: 1 });

  console.log('✅ Demo seed completed successfully!');
  await closeDb();
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
