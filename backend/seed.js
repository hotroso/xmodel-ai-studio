require('dotenv').config();
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { connectDb, getDb, closeDb } = require('./db');
const { processUploadedImage } = require('./imageProcessor');

const SCHEMA = process.env.SEED_SCHEMA || 'default';
const ASSETS_DIR = path.join(__dirname, 'seed-assets');
const CDN_DIR = process.env.CDN_DIR || path.join(__dirname, '../cdn/images');
const CDN_URL = (process.env.CDN_URL || 'http://localhost:8081/images').replace(/\/+$/, '');

async function upsertDoc(collection, filter, doc) {
  const db = getDb();
  const now = new Date().toISOString();
  await db.collection(collection).updateOne(
    { ...filter, _schema: SCHEMA },
    {
      $set: { ...doc, _schema: SCHEMA, _updated_at: now },
      $setOnInsert: { _created_at: now },
    },
    { upsert: true }
  );
}

async function publishSeedAsset(filename) {
  const srcPath = path.join(ASSETS_DIR, filename);
  if (!fs.existsSync(srcPath)) {
    return null;
  }

  const buffer = fs.readFileSync(srcPath);
  const hash = crypto.createHash('sha256').update(buffer).digest('hex');
  const ext = path.extname(filename).replace('.', '').toLowerCase() || 'webp';
  const dir1 = hash.substring(0, 2);
  const dir2 = hash.substring(2, 4);
  const destDir = path.join(CDN_DIR, dir1, dir2);
  fs.mkdirSync(destDir, { recursive: true });

  const destName = `${hash}.${ext}`;
  const destPath = path.join(destDir, destName);
  if (!fs.existsSync(destPath)) {
    fs.writeFileSync(destPath, buffer);
    await processUploadedImage(destPath, hash, ext);
  }

  return {
    hash,
    url: `${CDN_URL}/${dir1}/${dir2}/${destName}`,
  };
}

async function seed() {
  await connectDb();
  console.log(`🌱 Seeding demo data & sample AI images into schema "${SCHEMA}"...`);

  // 0. Publish bundled AI demo images into CDN volume
  const imgStreet = await publishSeedAsset('showcase-street.webp');
  const imgStudio = await publishSeedAsset('showcase-studio.webp');
  const imgOffice = await publishSeedAsset('showcase-office.webp');
  const imgCafe = await publishSeedAsset('showcase-cafe.webp');

  // 1. Demo Character Profile
  const demoProfile = {
    id: 'profile_demo_01',
    name: 'Linh (Demo AI Actor)',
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
    hair: 'Dark brown hair styled naturally',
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
      occupation: 'Creative Designer',
      education: 'Visual Arts',
      family: 'Close-knit family',
    },
    base_outfit: {
      top: 'Minimalist mustard off-shoulder top',
      bottom: 'High-waisted tailored trousers',
      accessories: 'Delicate silver watch',
    },
    photography: {
      quality: '8k photorealistic, natural skin texture, film grain',
      lighting: 'Soft natural daylight',
      composition: 'Cinematic shallow depth of field',
    },
    core_identity_prompt:
      'Vietnamese woman in her mid-20s with warm dark brown eyes, natural skin texture, soft oval face, dark brown hair, athletic slim build.',
    referenceImage: imgStreet ? imgStreet.url : null,
    referenceImageHash: imgStreet ? imgStreet.hash : null,
  };

  await upsertDoc('profiles', { _id: demoProfile.id }, { _id: demoProfile.id, id: demoProfile.id, data: demoProfile });
  if (imgStreet) {
    await upsertDoc('identity_images', { _id: demoProfile.id }, { _id: demoProfile.id, id: demoProfile.id, image: imgStreet.url });
  }

  // 2. Demo Categories
  const categories = [
    { _id: 'cat_lifestyle', id: 'cat_lifestyle', name: 'Lifestyle & Urban', tags: ['street', 'cafe', 'daily'] },
    { _id: 'cat_studio', id: 'cat_studio', name: 'Editorial Studio', tags: ['portrait', 'fashion', 'minimal'] },
    { _id: 'cat_office', id: 'cat_office', name: 'Modern Workspace', tags: ['office', 'corporate', 'smart-casual'] },
  ];
  for (const cat of categories) {
    await upsertDoc('categories', { _id: cat._id }, cat);
  }

  // 3. Demo Outfits
  const outfits = [
    {
      _id: 'outfit_mustard_casual',
      id: 'outfit_mustard_casual',
      name: 'Mustard Off-Shoulder Street Set',
      description: 'Warm mustard yellow off-shoulder ruched top with casual tailored bottom.',
      tags: ['street', 'summer', 'casual'],
      image: imgStreet ? { url: imgStreet.url, isDisabled: false } : undefined,
    },
    {
      _id: 'outfit_black_editorial',
      id: 'outfit_black_editorial',
      name: 'Minimalist Black Turtleneck',
      description: 'Fitted black long-sleeve turtleneck with sleek tailored trousers.',
      tags: ['studio', 'editorial', 'minimal'],
      image: imgStudio ? { url: imgStudio.url, isDisabled: false } : undefined,
    },
    {
      _id: 'outfit_sage_office',
      id: 'outfit_sage_office',
      name: 'Sage Smart-Casual Office Set',
      description: 'Pastel sage short-sleeve top with pleated skirt and office ID lanyard.',
      tags: ['office', 'smart-casual'],
      image: imgOffice ? { url: imgOffice.url, isDisabled: false } : undefined,
    },
  ];
  for (const outfit of outfits) {
    await upsertDoc('outfits', { _id: outfit._id }, outfit);
    if (outfit.image?.url) {
      await upsertDoc('outfits_thumbnails', { outfit_id: outfit.id }, { outfit_id: outfit.id, url: outfit.image.url });
    }
  }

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
  await upsertDoc('shot_bundles', { _id: shotBundle._id }, shotBundle);

  // 5. Demo Scenes
  const scenes = [
    {
      _id: 'scene_demo_cafe',
      id: 'scene_demo_cafe',
      name: 'Cozy Warm Cafe',
      action: 'sitting by a wooden cafe table holding a ceramic coffee cup, looking warmly toward camera',
      setting: 'cozy minimalist specialty coffee shop with warm wooden walls and soft ambient lighting',
      view: 'medium three-quarter view',
      props: 'ceramic coffee cup',
      lighting: 'warm soft indoor lighting',
      categoryId: 'cat_lifestyle',
      shots: shotBundle.shots,
      thumb: imgCafe?.url,
    },
    {
      _id: 'scene_demo_studio',
      id: 'scene_demo_studio',
      name: 'Minimalist Editorial Studio',
      action: 'standing naturally in side profile with relaxed confident posture',
      setting: 'clean grey cyclorama studio backdrop with soft directional lighting',
      view: 'side profile editorial view',
      props: 'none',
      lighting: 'soft diffused studio key light',
      categoryId: 'cat_studio',
      shots: shotBundle.shots,
      thumb: imgStudio?.url,
    },
    {
      _id: 'scene_demo_office',
      id: 'scene_demo_office',
      name: 'Modern Office Workspace',
      action: 'sitting at an office desk with laptop and notebook, smiling naturally at camera',
      setting: 'bright modern open-plan office with desks and soft background depth of field',
      view: 'eye-level medium shot',
      props: 'laptop, pen, notebook, ID lanyard',
      lighting: 'clean neutral daylight office lighting',
      categoryId: 'cat_office',
      shots: shotBundle.shots,
      thumb: imgOffice?.url,
    },
  ];
  for (const { thumb, ...scene } of scenes) {
    await upsertDoc('scenes', { _id: scene._id }, scene);
    if (thumb) {
      await upsertDoc('scenes_thumbnails', { scene_id: scene.id }, { scene_id: scene.id, url: thumb });
    }
  }

  // 6. Demo Generated Images & Tracking Logs (so Gallery & Analytics show real AI examples immediately)
  const nowIso = new Date().toISOString();
  const sampleOutputs = [
    { id: 'img_demo_street', scene_id: 'scene_demo_cafe', shot_name: 'Street Daylight Portrait', outfit_id: 'outfit_mustard_casual', img: imgStreet },
    { id: 'img_demo_cafe', scene_id: 'scene_demo_cafe', shot_name: 'Hero Portrait - Medium Shot', outfit_id: 'outfit_mustard_casual', img: imgCafe },
    { id: 'img_demo_studio', scene_id: 'scene_demo_studio', shot_name: 'Editorial Side Profile', outfit_id: 'outfit_black_editorial', img: imgStudio },
    { id: 'img_demo_office', scene_id: 'scene_demo_office', shot_name: 'Workspace Portrait', outfit_id: 'outfit_sage_office', img: imgOffice },
  ];

  for (const item of sampleOutputs) {
    if (!item.img) continue;
    await upsertDoc(
      'generated_images',
      { _id: item.id },
      {
        _id: item.id,
        id: item.id,
        scene_id: item.scene_id,
        profile_id: demoProfile.id,
        shot_id: 'shot_medium',
        shot_name: item.shot_name,
        url: item.img.url,
        outfit_id: item.outfit_id,
        created_at: nowIso,
      }
    );
    await upsertDoc(
      'tracking_user',
      { _id: `track_${item.id}` },
      {
        _id: `track_${item.id}`,
        id: `track_${item.id}`,
        tracking_id: 'demo_seed',
        time_created: nowIso,
        time_done: nowIso,
        status: 'success',
        scene_id: item.scene_id,
        shot_name: item.shot_name,
        profile_id: demoProfile.id,
        date_of: nowIso.slice(0, 10),
      }
    );
  }

  // 7. Demo ReactFlow Workflow (matches custom nodeTypes in WorkflowCanvas.tsx: profile -> scene -> shotBundle -> outfit -> output)
  const workflow = {
    _id: 'wf_demo_editorial',
    id: 'wf_demo_editorial',
    name: 'Editorial Starter Workflow',
    description: 'Links demo AI actor, scene, 3-shot bundle, outfit, and output generator node',
    nodes: [
      { id: 'profile_1', type: 'profile', position: { x: 20, y: 120 }, data: { profileId: demoProfile.id } },
      { id: 'scene_2', type: 'scene', position: { x: 280, y: 120 }, data: { sceneId: 'scene_demo_cafe' } },
      { id: 'shotBundle_3', type: 'shotBundle', position: { x: 630, y: 120 }, data: { bundleId: 'bundle_editorial_3' } },
      { id: 'outfit_4', type: 'outfit', position: { x: 980, y: 120 }, data: { outfitId: 'outfit_mustard_casual', outfitImageUrl: imgStreet ? imgStreet.url : '' } },
      { id: 'output_5', type: 'output', position: { x: 1340, y: 120 }, data: { taskCount: 3 } },
    ],
    edges: [
      { id: 'e_profile_scene', source: 'profile_1', target: 'scene_2' },
      { id: 'e_scene_bundle', source: 'scene_2', target: 'shotBundle_3' },
      { id: 'e_bundle_outfit', source: 'shotBundle_3', target: 'outfit_4' },
      { id: 'e_outfit_output', source: 'outfit_4', target: 'output_5' },
    ],
    created_at: nowIso,
    updated_at: nowIso,
  };
  await upsertDoc('config_workflows', { _id: workflow._id }, workflow);
  await upsertDoc('queue_metadata', { _id: 'queue_meta' }, { _id: 'queue_meta', id: 'queue_meta', version: 1 });
  await upsertDoc(
    'site_config',
    { _id: 'site_config_id' },
    { _id: 'site_config_id', id: 'site_config_id', current_schema: SCHEMA, available_schemas: 'default,dev' }
  );

  console.log('✅ Demo seed & sample AI images completed successfully!');
  await closeDb();
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
