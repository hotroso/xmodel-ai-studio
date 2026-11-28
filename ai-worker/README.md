# AI Worker (`ai-worker`)

Background TypeScript worker that polls the MongoDB-backed REST API queue and generates consistent character images using **Google Gemini (`gemini-2.5-flash-image`)**.

## How It Works

1. Polls `GET /rest/v1/queue_metadata?id=queue_meta` every 5 seconds for `version` changes.
2. Fetches pending tasks from `GET /rest/v1/queue` and claims one with a unique `worker_id`.
3. Resolves up to 3 reference images (Character Face/Identity from `STORAGE_PATH` or `CDN_URL`, Outfit reference, Scene reference).
4. Builds structured `systemInstruction` and `userPrompt` (`utils/PromptHelper.ts`) and calls `@google/genai`.
5. Uploads the generated image to Backend `POST /images` (and optionally ImgBB if `IMG_BB_KEY` is configured).
6. Updates `scenes_thumbnails`, `outfits_thumbnails`, `generated_images`, `usage_prompts`, `tracking_user`, and marks the queue task completed.
7. Automatically backs off for `QUOTA_WAIT_TIME_MINUTES` when hitting Gemini HTTP `429` / quota limits.

## Configuration

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Key variables:
- `API_URL` — Backend API base URL (e.g. `http://localhost:3000`)
- `BACKEND_API_KEY` — API key accepted by `backend`
- `SCHEMA` — Tenant schema (`default` or `dev`)
- `GEMINI_API_KEY` — Google Gemini API key
- `CDN_URL` — CDN images base URL
- `STORAGE_PATH` — Local path to CDN images directory (for fast disk reads)
- `GENERATION_DELAY_SECONDS` — Delay between tasks (default: `20`)
- `QUOTA_WAIT_TIME_MINUTES` — Cooldown on quota errors (default: `60`)

## Run

```bash
npm install
npm run worker
```
