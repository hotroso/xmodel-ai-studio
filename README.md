# XModel AI Studio

[![CI](https://github.com/hotroso/xmodel-ai-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/hotroso/xmodel-ai-studio/actions/workflows/ci.yml)
[![Publish Packages](https://github.com/hotroso/xmodel-ai-studio/actions/workflows/publish.yml/badge.svg)](https://github.com/hotroso/xmodel-ai-studio/actions/workflows/publish.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

An open-source, self-hosted **Consistent AI Character / Actor Image Studio** by **[Hotroso](https://github.com/hotroso)**, powered by **Google Gemini (`gemini-2.5-flash-image`)**, **MongoDB**, **ReactFlow**, and **Docker Compose**.

Design detailed character profiles, reusable scenes, outfits, categories, shot bundles, and visual workflows — then generate consistent character photos asynchronously via a multi-key AI worker with automatic CDN deduplication, thumbnails, and usage analytics.

---

## Screenshots

| Result Gallery (with bundled AI sample data) | Workflow Studio (ReactFlow) |
| :---: | :---: |
| ![Result Gallery](./docs/assets/ui-gallery.webp) | ![Workflow Studio](./docs/assets/ui-workflows.webp) |

<details>
<summary>View Identity Profile Editor screenshot</summary>

![Identity Profile](./docs/assets/ui-profile.webp)

</details>

---

## What's New in v2.0

- **Server-Side JWT Authentication**: Replaced hardcoded client auth & exposed frontend API keys with `/auth/login`, `/auth/me`, `/auth/config` (`ADMIN_USERNAME` + `ADMIN_PASSWORD` / `ADMIN_PASSWORD_HASH` + `JWT_SECRET`, or `AUTH_ENABLED=false` for local dev).
- **Collection Whitelist Security**: `/rest/v1/:table` now enforces an explicit `ALLOWED_COLLECTIONS` allowlist.
- **Built-in Node.js Image Processor (`sharp`)**: Default lightweight `IMAGE_PROCESSOR_MODE=node` generates 400px thumbnails & raw backups without requiring PHP/Python — while keeping the optional PHP + Python LSB-watermark daemon via `--profile php-queue`.
- **Upgraded AI Worker**: Automatic multi-key Gemini rotation (`GEMINI_API_KEYS`) on `429`/quota limits, immediate queue draining fix, configurable `GEMINI_MODEL` & `GEMINI_SAFETY_THRESHOLD`.
- **Expanded Studio UI**: Added **Login Gate**, **Outfits & Categories Manager**, **ReactFlow Workflow Studio** (with 1-click batch enqueue), and **Queue & Usage Analytics**.
- **Demo Seed Script**: Run `npm run seed` in `backend/` (or via Docker) to populate sample character, scenes, outfits, shot bundle, and workflow.

---

## Architecture

```mermaid
flowchart LR
    User["Browser"] --> FE["frontend\nReact 19 + ReactFlow + Nginx\n(:8080)"]
    FE -->|"JWT Bearer Auth\nREST API + POST /images"| BE["backend\nNode.js + Express + sharp\n(:3000)"]
    FE -->|"Load Images"| CDN["cdn\nNginx Static CDN\n(:8081)"]

    BE --> MONGO[("mongo\nMongoDB 7\n(:27017)")]
    BE -->|"SHA-256 images\n+ 400px thumb (sharp)"| VOL_CDN[("cdn_data volume")]
    BE -.->|"Optional PHP Queue\n(IMAGE_PROCESSOR_MODE=queue)"| IQ["image-queue\nPHP CLI + Python\n(profile: php-queue)"]
    IQ -.-> VOL_CDN
    VOL_CDN --> CDN

    WORKER["ai-worker\nTypeScript + @google/genai\n(Multi-key rotation)"] -->|"INTERNAL_API_KEY\nPoll & drain queue"| BE
    WORKER -->|"Read ref images"| VOL_CDN
    WORKER -->|"generateContent"| GEMINI["Google Gemini API"]
    WORKER -.->|"Optional mirror"| IMGBB["ImgBB API"]
```

## Quick Start (Docker Compose)

### Prerequisites
- [Docker](https://docs.docker.com/get-docker/) & Docker Compose v2+
- One or more [Google Gemini API keys](https://aistudio.google.com/apikey)

### 1. Clone & configure environment

```bash
git clone https://github.com/hotroso/xmodel-ai-studio.git
cd xmodel-ai-studio
cp .env.example .env
```

Edit `.env` and set:
- `ADMIN_PASSWORD` & `JWT_SECRET` (or set `AUTH_ENABLED=false` for local dev without login)
- `INTERNAL_API_KEY` & `API_KEYS` (service key between `backend` and `ai-worker`)
- `GEMINI_API_KEYS` (one or more comma-separated Gemini API keys)

### 2. Start all services

Using prebuilt images from **GitHub Container Registry (GHCR)**:

```bash
docker compose pull
docker compose up -d
```

Or build locally from source:

```bash
docker compose up -d --build
```

*(Optional)* Enable the PHP + Python LSB watermark daemon instead of built-in `sharp`:
```bash
IMAGE_PROCESSOR_MODE=queue docker compose --profile php-queue up -d
```

### 3. (Optional) Seed demo data

```bash
docker compose exec backend npm run seed
```

### 4. Access the services

| Service | Default URL | Description |
|---|---|---|
| **Studio UI** | `http://localhost:8080` | Web studio (Profiles, Scenes, Outfits, Categories, Shot Bundles, Workflows, Gallery, Analytics) |
| **Backend API** | `http://localhost:3000` | REST API (`/auth/*`, `/rest/v1/:table`, `/images`, `/health`) |
| **Static CDN** | `http://localhost:8081` | Serves processed images & thumbnails from `/images/...` |
| **MongoDB** | `localhost:27017` | Database (`modelai`) |

#### Published Docker Packages (GHCR)

| Service | Image |
|---|---|
| **Frontend** | `ghcr.io/hotroso/xmodel-ai-studio-frontend:latest` |
| **Backend API** | `ghcr.io/hotroso/xmodel-ai-studio-backend:latest` |
| **AI Worker** | `ghcr.io/hotroso/xmodel-ai-studio-ai-worker:latest` |
| **Image Queue** | `ghcr.io/hotroso/xmodel-ai-studio-image-queue:latest` |

---

## Contributing

Contributions, issues, and feature requests are welcome at [hotroso/xmodel-ai-studio](https://github.com/hotroso/xmodel-ai-studio).

## License

This project is licensed under the [MIT License](./LICENSE) — Copyright (c) 2026 Hotroso.
