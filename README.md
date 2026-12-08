# ATELIER 3D — Realistic 3D Virtual Fashion Marketplace

A scalable, browser-based 3D virtual fashion marketplace built with **React**, **TypeScript**, **Next.js**, **Three.js**, and **React Three Fiber**.

## Current Milestone: Phase 1 — Realistic 3D Human Studio Viewer

Phase 1 delivers a real-time browser 3D studio showcasing realistic rigged male (`Marcus`) and female (`Elena`) human models:

- **Realistic 3D Human Models (GLB / glTF 2.0 + Meshopt + WebP)**: Detailed facial features, natural human proportions, realistic skin textures, articulated hands/fingers, bare anatomical feet (`Base Anatomy` mode), hair, and a secondary `Studio Attire` layer.
- **Natural Standing & Movement Animations**: Shared humanoid `Bip01` skeleton driven by motion-capture clips (`Standing Calm`, `Natural Idle`, `Active Shift`, `Look Around`) with smooth cross-fading and natural facial blendshape eye blinking.
- **360-Degree Studio Viewport**: Smooth OrbitControls, camera presets (`Full Body`, `Front`, `Left`, `Right`, `Rear`, `Face & Hair`, `Hands & Feet`), 360° turntable mode, calibrated three-point fashion lighting, procedural local studio IBL reflections, and 3 lighting environments (`Daylight Atelier`, `Warm Boutique`, `Editorial Studio`).
- **Extensible Monorepo Foundation**: Clean separation between `packages/shared` (domain models + pluggable `MarketplaceBackendAdapter`) and `apps/web` (Next.js App Router + R3F viewer), ready for Phases 2–7.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Swapping in Commercial Studio GLB Models

To replace the default Phase 1 models with custom Blender, Character Creator 4, or Daz3D `.glb` assets:

1. Export as binary `.glb` (`1 unit = 1 meter`, Y-up, facing `+Z`, Meshopt/Draco compressed, WebP or KTX2 textures).
2. Place the file in `apps/web/public/models/avatars/` (or your cloud CDN bucket).
3. Update the corresponding `glbUrl` entry in `apps/web/src/lib/avatar-manifest.ts`.

See [docs/asset-pipeline.md](docs/asset-pipeline.md) for the full canonical human & CLO 3D garment specification.

## 3D Asset Attribution

Default Phase 1 human models and motion-capture clips are from the **Microsoft Rocketbox Avatar Library** (`Copyright (c) 2020 Microsoft`, MIT License; Gonzalez-Franco et al., *Frontiers in Virtual Reality* 2020), packaged as web-optimized GLB by `codepawl/rocketbox-avatars-glb` and `codepawl/rocketbox-motions-glb`. Full license text is included at `apps/web/public/models/LICENSES.md`.
