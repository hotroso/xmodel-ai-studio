# XModel AI Studio

[![CI](https://github.com/hotroso/xmodel-ai-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/hotroso/xmodel-ai-studio/actions/workflows/ci.yml)
[![Publish Packages](https://github.com/hotroso/xmodel-ai-studio/actions/workflows/publish.yml/badge.svg)](https://github.com/hotroso/xmodel-ai-studio/actions/workflows/publish.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

An open-source, self-hosted **Consistent AI Character / Actor Image Studio** by **[Hotroso](https://github.com/hotroso)**, powered by **Google Gemini (`gemini-2.5-flash-image`)**, **MongoDB**, and a multi-service Docker architecture.

Design detailed character profiles, reusable scenes, outfits, and shot bundles, then generate consistent character photos through an asynchronous queue worker with automatic CDN deduplication, invisible watermarking, EXIF/PNG metadata tagging, and thumbnail generation.

---

## Architecture

```mermaid
flowchart LR
    User["Browser"] --> FE["frontend\nReact + Vite + Nginx\n(:8080)"]
    FE -->|"REST API + POST /images\n(apikey, X-Schema)"| BE["backend\nNode.js + Express\n(:3000)"]
    FE -->|"Load Images"| CDN["cdn\nNginx Static CDN\n(:8081)"]

    BE --> MONGO[("mongo\nMongoDB 7\n(:27017)")]
    BE -->|"SHA-256 images"| VOL_CDN[("cdn_data volume")]
    BE -->|"Job JSON"| VOL_Q[("queue_data volume")]

    VOL_CDN --> CDN
    VOL_Q --> IQ["image-queue\nPHP CLI + Python\n(Pillow + piexif)"]
    IQ -->|"Backup ori/\nLSB Watermark + EXIF\n400px Thumbnail"| VOL_CDN

    WORKER["ai-worker\nTypeScript + @google/genai"] -->|"Poll queue_metadata & queue"| BE
    WORKER -->|"Read ref images"| VOL_CDN
    WORKER -->|"generateContent"| GEMINI["Google Gemini API"]
    WORKER -.->|"Optional mirror"| IMGBB["ImgBB API"]
```

## Project Structure

```text
xmodel-ai-studio/
├── .github/workflows/ci.yml # GitHub Actions CI (Frontend, AI Worker, Backend, Image Queue, Docker Compose)
├── docker-compose.yml       # Full 6-service stack (mongo, backend, cdn, image-queue, ai-worker, frontend)
├── .env.example             # Root environment configuration template
├── frontend/                # React 19 + Vite + Tailwind Studio UI
├── backend/                 # Node.js + Express + MongoDB generic REST API & image upload
├── ai-worker/               # TypeScript background worker calling Google Gemini API
├── image-queue/             # PHP CLI daemon + Python (Pillow/piexif) image post-processor
├── cdn/                     # Nginx & Apache static CDN configurations
└── docs/
    └── ARCHITECTURE.md      # Detailed system design & roadmap notes
```

## Quick Start (Docker Compose)

### Prerequisites
- [Docker](https://docs.docker.com/get-docker/) & Docker Compose v2+
- A [Google Gemini API key](https://aistudio.google.com/apikey)

### 1. Clone & configure environment

```bash
git clone https://github.com/hotroso/xmodel-ai-studio.git
cd xmodel-ai-studio
cp .env.example .env
```

Edit `.env` and set:
- `GEMINI_API_KEY` — your Google Gemini API key (used by `ai-worker`)
- `API_KEYS`, `BACKEND_API_KEY`, `VITE_API_KEY` — replace `dev-api-key-change-me` with your own shared key
- `OWNER_NAME` — owner name embedded in EXIF/PNG metadata and LSB watermark

> **Tip:** By default, Docker Compose runs a local MongoDB 7 container. To use MongoDB Atlas instead, set `MONGODB_URI` in `.env`.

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

#### Published Docker Packages (GHCR)

| Service | Image |
|---|---|
| **Frontend** | `ghcr.io/hotroso/xmodel-ai-studio-frontend:latest` |
| **Backend API** | `ghcr.io/hotroso/xmodel-ai-studio-backend:latest` |
| **AI Worker** | `ghcr.io/hotroso/xmodel-ai-studio-ai-worker:latest` |
| **Image Queue** | `ghcr.io/hotroso/xmodel-ai-studio-image-queue:latest` |

### 3. Access the services

| Service | Default URL | Description |
|---|---|---|
| **Studio UI** | `http://localhost:8080` | Web interface for managing profiles, scenes, shot bundles, queue, and gallery |
| **Backend API** | `http://localhost:3000` | REST API (`/rest/v1/:table`, `/images`, `/health`, `/tracker.html`) |
| **Static CDN** | `http://localhost:8081` | Serves processed images & thumbnails from `/images/...` |
| **MongoDB** | `localhost:27017` | Database (`modelai`) |

### 4. View logs

```bash
docker compose logs -f backend ai-worker image-queue
```

---

## Running Services Locally (Without Docker)

Each service includes its own `.env.example`:

1. **Backend (`backend/`)**:
   ```bash
   cd backend && cp .env.example .env && npm install && npm start
   ```
2. **Frontend (`frontend/`)**:
   ```bash
   cd frontend && cp .env.example .env && npm install && npm run dev
   ```
3. **AI Worker (`ai-worker/`)**:
   ```bash
   cd ai-worker && cp .env.example .env && npm install && npm run worker
   ```
4. **Image Queue (`image-queue/`)**:
   ```bash
   cd image-queue && cp .env.example .env
   python3 -m venv venv && ./venv/bin/pip install -r requirements.txt
   php queue_processor.php
   ```

---

## Versioning & Roadmap

- **v1.0 (Current release)**: Clean open-source consolidation of the multi-service architecture (`frontend`, `backend`, `ai-worker`, `image-queue`, `cdn`) with environment-based configuration, GitHub Actions CI, and full Docker Compose orchestration.
- **v2.0 (Planned)**:
  - Server-side JWT/Session authentication & multi-user workspaces (replacing shared API key auth on frontend)
  - Collection whitelist & schema validation in Backend API
  - Expanded Studio UI (Outfits, Categories, ReactFlow Workflows, Usage Analytics)
  - Optional Node.js (`sharp`) image processor mode & S3/R2 storage adapter

## Contributing

Contributions, issues, and feature requests are welcome! Feel free to open an issue or submit a pull request at [hotroso/xmodel-ai-studio](https://github.com/hotroso/xmodel-ai-studio).

## License

This project is licensed under the [MIT License](./LICENSE) — Copyright (c) 2026 Hotroso.
