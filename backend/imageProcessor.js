const fs = require('fs');
const path = require('path');

let sharp = null;
try {
  sharp = require('sharp');
} catch {
  // Optional: sharp may not be installed if user only uses PHP queue mode
}

const MODE = (process.env.IMAGE_PROCESSOR_MODE || 'node').toLowerCase(); // 'node' | 'queue' | 'both' | 'none'
const THUMB_MAX_WIDTH = parseInt(process.env.THUMB_MAX_WIDTH || '400', 10);
const OWNER_NAME = process.env.OWNER_NAME || 'XModel AI Studio';

function enqueuePhpJob(filePath, hash) {
  try {
    const queueDir = process.env.QUEUE_DIR || path.join(__dirname, '../image-queue/queue');
    if (!fs.existsSync(queueDir)) {
      fs.mkdirSync(queueDir, { recursive: true });
    }

    const job = {
      id: `${Date.now()}_${Math.random().toString(36).substring(2, 11)}`,
      hash,
      file_path: filePath,
      owner: OWNER_NAME,
      created_at: Math.floor(Date.now() / 1000),
    };

    const jobFile = path.join(queueDir, `${job.id}.json`);
    fs.writeFileSync(jobFile, JSON.stringify(job, null, 2));
    console.log(`✅ Queued PHP image processing job: ${job.id}`);
  } catch (error) {
    console.error('❌ Failed to queue PHP image job:', error.message);
  }
}

async function processWithSharp(filePath, ext) {
  if (!sharp) {
    console.warn('⚠️  sharp is not available; skipping Node image processing.');
    return null;
  }

  try {
    // 1. Optional raw backup to ori/
    if (process.env.BACKUP_ORIGINALS !== 'false') {
      const cdnBaseDir = process.env.CDN_BASE_DIR || path.dirname(process.env.CDN_DIR || path.join(__dirname, '../cdn/images'));
      const oriDir = path.join(cdnBaseDir, 'ori');
      fs.mkdirSync(oriDir, { recursive: true });
      const parsed = path.parse(filePath);
      const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 15);
      fs.copyFileSync(filePath, path.join(oriDir, `${parsed.name}_${stamp}${parsed.ext}`));
    }

    // 2. Generate 400px thumbnail alongside the original file
    const parsed = path.parse(filePath);
    const thumbPath = path.join(parsed.dir, `${parsed.name}_thumb${parsed.ext}`);

    const pipeline = sharp(filePath).rotate().resize({
      width: THUMB_MAX_WIDTH,
      withoutEnlargement: true,
    });

    if (ext === 'jpg' || ext === 'jpeg') {
      await pipeline.jpeg({ quality: 85, mozjpeg: true }).toFile(thumbPath);
    } else if (ext === 'webp') {
      await pipeline.webp({ quality: 85 }).toFile(thumbPath);
    } else {
      await pipeline.png({ compressionLevel: 8 }).toFile(thumbPath);
    }

    return thumbPath;
  } catch (error) {
    console.error('❌ sharp image processing error:', error.message);
    return null;
  }
}

async function processUploadedImage(filePath, hash, ext) {
  if (MODE === 'none') return;

  if (MODE === 'node' || MODE === 'both') {
    await processWithSharp(filePath, ext);
  }

  if (MODE === 'queue' || MODE === 'both') {
    enqueuePhpJob(filePath, hash);
  }
}

module.exports = {
  IMAGE_PROCESSOR_MODE: MODE,
  processUploadedImage,
};
