const DEFAULT_COLLECTIONS = [
  'profiles',
  'profile_ids',
  'identity_images',
  'all_identity_images',
  'scenes',
  'scenes_thumbnails',
  'scene_outfits',
  'categories',
  'outfits',
  'outfits_thumbnails',
  'shot_bundles',
  'shots',
  'config_workflows',
  'queue',
  'queue_metadata',
  'queue_info',
  'generated_images',
  'usage_prompts',
  'tracking_user',
  'tracking_info',
  'app_settings',
  'site_config',
];

const extra = (process.env.EXTRA_ALLOWED_COLLECTIONS || '')
  .split(',')
  .map((c) => c.trim())
  .filter(Boolean);

const ALLOWED_COLLECTIONS = new Set([...DEFAULT_COLLECTIONS, ...extra]);

function validateTable(req, res, next) {
  const { table } = req.params;
  if (!table || !/^[a-z0-9_]{1,64}$/.test(table)) {
    return res.status(400).json({ error: 'Invalid collection name' });
  }
  if (!ALLOWED_COLLECTIONS.has(table)) {
    return res.status(403).json({
      error: `Collection "${table}" is not in ALLOWED_COLLECTIONS`,
    });
  }
  return next();
}

module.exports = {
  ALLOWED_COLLECTIONS,
  validateTable,
};
