# Image Queue Processor (`image-queue`)

Standalone PHP CLI + Python (`Pillow`, `piexif`) daemon that post-processes images uploaded through `POST /images` on the backend.

## Pipeline

1. Backend writes uploaded image to `CDN_DIR` and creates a JSON job file in `QUEUE_DIR`.
2. `queue_processor.php` polls `QUEUE_DIR` every 1 second and moves each job to `PROCESSING_DIR` as a lock.
3. Invokes `process_image.py <input> <output> <owner>`:
   - Backs up the raw original to `<CDN_BASE_DIR>/ori/<hash>_<timestamp>.<ext>`.
   - Embeds an invisible LSB steganography watermark (`OWNER_NAME`).
   - Writes clean EXIF (JPEG) or PNG text metadata (`Author`, `Copyright`).
   - Generates a `400px`-wide thumbnail (`<hash>_thumb.<ext>`).
4. Replaces the original CDN file atomically and removes the job lock file.

## Local Setup (Without Docker)

```bash
cp .env.example .env
python3 -m venv venv
./venv/bin/pip install -r requirements.txt
php queue_processor.php
```

For systemd deployment, customize and install `image-queue.service`.
