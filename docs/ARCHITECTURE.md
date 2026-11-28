# XModel AI Studio — System Architecture & Context

## 1. Overview

**XModel AI Studio** is a self-hosted **Consistent AI Character / Actor Image Studio** powered by **Google Gemini (`gemini-2.5-flash-image`)**, **MongoDB**, and a multi-service Docker architecture.

Core capabilities:
- Manage detailed **Character Profiles (Actors)** (facial structure, body, hair, personality, base outfit, photography style) and identity reference images.
- Manage reusable **Scenes**, **Categories**, **Outfits**, **Shot Bundles / Shots**, and **Workflows**.
- Process generation jobs asynchronously via a MongoDB-backed queue (`queue` + `queue_metadata` version polling).
- Serve deduplicated (SHA-256) images via a static CDN with an asynchronous post-processing daemon (raw backup, LSB steganography watermark, EXIF/PNG metadata, 400px thumbnails).

---

## 2. Services

| Service | Directory | Stack | Responsibility |
|---|---|---|---|
| **Frontend** | `frontend/` | React 19, Vite, TailwindCSS, Nginx | Studio UI for managing profiles, scenes, shot bundles, queue, and gallery |
| **Backend API** | `backend/` | Node.js, Express, MongoDB driver | PostgREST-style generic CRUD (`/rest/v1/:table`), bulk operations, multi-tenancy (`X-Schema`), `POST /images` upload + SHA-256 dedup + queue job creation |
| **AI Worker** | `ai-worker/` | TypeScript (`tsx`), `@google/genai` | Polls `queue_metadata`/`queue`, resolves up to 3 reference images (Character + Outfit + Scene), calls Gemini `gemini-2.5-flash-image`, uploads results & updates thumbnails/logs |
| **Image Queue** | `image-queue/` | PHP 8.3 CLI + Python 3 (`Pillow`, `piexif`) | Watches JSON jobs in `QUEUE_DIR`, backs up raw original to `ori/`, adds LSB watermark + EXIF/PNG metadata, creates `400px` `_thumb` |
| **Static CDN** | `cdn/` | Nginx (Docker) / Apache (`.htaccess`) | Serves `/images/<h0..1>/<h2..3>/<sha256>.<ext>` with CORS `*` and 1-year immutable cache; blocks public access to `/ori/` |
| **Database** | Docker `mongo:7` | MongoDB 7 (or MongoDB Atlas) | Stores all collections in database `modelai` |

---

## 3. MongoDB Collections (`modelai`)

| Collection | Key Fields | Purpose |
|---|---|---|
| `profiles` | `id`, `data`, `_schema` | Character / Actor profiles |
| `identity_images` | `id`, `image`, `_schema` | Primary reference image per character |
| `all_identity_images` | `id`, `url`, `_schema` | Gallery of identity images |
| `scenes` | `id`, `name`, `action`, `setting`, `view`, `props`, `lighting` | Scene definitions |
| `scenes_thumbnails` | `scene_id`, `url`, `imgBB` | Scene preview thumbnails |
| `categories` | `id`, `name`, `tags` | Scene categories |
| `outfits` | `id`, `name`, `description`, `tags`, `image` | Reusable outfit definitions |
| `outfits_thumbnails` | `outfit_id`, `url`, `imgBB` | Outfit preview thumbnails |
| `scene_outfits` | `id`, `image` | Per-scene outfit reference images |
| `shot_bundles` | `id`, `name`, `description`, `shots`, `tags` | Grouped camera angle templates |
| `shots` | `shot_id`, `role`, `shot_type`, `camera_angle`, `composition`, `focus` | Individual shot templates |
| `config_workflows` | `id`, `name`, `nodes`, `edges` | ReactFlow workflow graphs |
| `queue` | `id`, `shotSnapshot`, `sceneSnapshot`, `profileSnapshot`, `outfitSnapshot`, `status`, `worker_id` | Asynchronous generation queue |
| `queue_metadata` | `id: "queue_meta"`, `version` | Version counter for lightweight worker polling |
| `generated_images` | `id`, `scene_id`, `profile_id`, `shot_id`, `shot_name`, `url`, `outfit_id`, `imgBB` | Generated output catalog |
| `usage_prompts` | `imgId`, `parts` | Archived prompts sent to Gemini |
| `tracking_user` | `tracking_id`, `time_created`, `time_done`, `status`, `scene_id`, `profile_id`, `date_of` | Execution telemetry logs |
| `tracking_info` | `id`, `name` | Tracking client metadata |
| `app_settings` | `key`, `value` | Persisted app state (e.g. `last_active_profile_id`, `queue_paused_state`) |

---

## 4. Roadmap for v2.0

1. **Server-side Authentication**: Replace shared API key on frontend with JWT / HttpOnly cookie auth (supporting single-admin via `.env` and multi-user workspaces).
2. **Collection Whitelist & Validation**: Restrict `/rest/v1/:table` to an explicit allowlist of collections with schema validation.
3. **Expanded Frontend UI**: Add dedicated UI views for `outfits`, `categories`, `config_workflows` (ReactFlow), and `tracking_user` analytics.
4. **Worker Loop Enhancement**: Immediately drain remaining `pending` items in `queue` without waiting for another `queue_metadata.version` increment.
5. **Optional Node.js Image Processor**: Add a lightweight `sharp`-based processor mode and S3/R2 storage adapter alongside the PHP+Python daemon.
