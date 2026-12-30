# Reading Assistant

A calm, device-local reading and learning website for English study text.

## Setup

```powershell
npm.cmd install
npm.cmd run dev
```

Open `http://localhost:3000`.

## Checks

```powershell
npm.cmd run lint
npm.cmd run test
npm.cmd run build
```

The production site is exported as static files in `out/`.

## Privacy

The app keeps student text, recordings and progress on the device. It has no backend or remote AI service.

Activity 5 speech checking is temporarily disabled. Learners can record and play back their reading, then continue without scoring. The on-device checker code remains in the project for later.

## Project layout

- `src/app`: pages
- `src/components`: interface components
- `src/lib/db`: IndexedDB schema and settings
- `src/lib/speech`: later speech helpers
- `src/lib/rag`: later local search helpers
- `src/lib/ai`: later browser AI helpers
- `src/workers`: later Web Workers
- `src/content`: later lesson JSON
- `public/audio`: later recorded clips
- `training`: later Colab notebooks and data scripts
- `docs`: later architecture and benchmark notes
