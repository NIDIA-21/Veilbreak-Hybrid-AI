# VEILBREAK — Echoes Beyond the Rift

> **Hybrid AI Game Master for Real-Time Multiplayer RPGs**  
> Built for **Google #BuildHybridAI 2026**

VEILBREAK is a dark-fantasy, multiplayer-oriented RPG prototype built with **Phaser 3**, **React**, **TypeScript**, and **Firebase AI Logic**, demonstrating genuine **on-device + cloud hybrid AI inference** in the browser.

---

## Overview

In VEILBREAK, players explore **Ashveil Settlement**, investigate the **Rift Altar**, and channel **Veil Strike** abilities while two complementary AI systems power the experience:

1. **Cloud AI Game Master (`InferenceMode.ONLY_IN_CLOUD`)** — Uses **Gemini 3 Flash** (`gemini-3-flash-preview`) via Firebase AI Logic to generate structured, schema-validated narrative events, world events, threat levels, and mission objective updates when interacting with the Rift Altar (`E` / right-click).
2. **Hybrid Tactical Companion (`InferenceMode.PREFER_ON_DEVICE`)** — Runs **on-device** via Chrome Built-in AI (`ON_DEVICE`) when available and automatically falls back to **Firebase AI Logic cloud inference** (`IN_CLOUD`) when on-device execution is unavailable, delivering real-time tactical guidance on ability activation (`Q` / double right-click).

> **Prototype Scope Note:** VEILBREAK is a multiplayer-oriented RPG prototype. Firebase Authentication, Cloud Firestore, and Realtime Database service modules (`src/firebase/auth.ts`, `src/firebase/firestore.ts`, `src/firebase/realtime.ts`, `src/services/multiplayer/`) are scaffolded in the codebase, while live cross-client synchronized multiplayer gameplay is not yet wired into the active game loop.

---

## Key Features

- **Playable Phaser 3 World:** Isometric-style dark-fantasy settlement with WASD/Shift movement, collision sliding, camera follow, atmospheric fog/particles, and interactive Rift Altar (`E` / right-click).
- **Verified Cloud AI Game Master:** Pressing `E` at the Rift Altar triggers `GameMasterService.requestDecision()` (`ONLY_IN_CLOUD`), displaying a loading indicator and rendering the validated Gemini JSON (`title`, `mood`, `threatLevel`, `narrative`, `worldEvent`, `objectiveUpdate`, `recommendedAction`) directly inside the interaction popup alongside archived lore.
- **Verified Hybrid On-Device + Cloud Fallback Companion:** Pressing `Q` triggers `PlayerCompanionService.interpretAction()` (`PREFER_ON_DEVICE`), calling `initializeDeviceModel()` after genuine user interaction and normalizing `InferenceSource.ON_DEVICE` vs `InferenceSource.IN_CLOUD` in both Console logs and the in-game HUD/toast (`ON-DEVICE` vs `CLOUD FALLBACK`).
- **Firebase App Check (`Basic – Enforced`):** Protects Gemini API calls using `useLimitedUseAppCheckTokens: true` and supports the official Firebase App Check Debug Provider in local development without disabling enforcement.
- **Honest Error & Inference Monitoring:** Runtime JSON schema validation (`validateGameMasterDecision`, `validateCompanionPayload`) and explicit typed errors (`AIServiceError`) ensure no mock or fabricated AI responses are ever presented as real AI output.

---

## Hybrid AI Architecture & Firebase AI Logic

| Service | File | `InferenceMode` | Runtime Paths | Trigger |
|---|---|---|---|---|
| **Cloud AI Game Master** | `src/services/ai/gameMaster.ts` | `InferenceMode.ONLY_IN_CLOUD` | `IN_CLOUD` (`gemini-3-flash-preview`) | `E` / right-click at Rift Altar |
| **Tactical Player Companion** | `src/services/ai/playerCompanion.ts` | `InferenceMode.PREFER_ON_DEVICE` | `ON_DEVICE` (Chrome Built-in AI) with automatic `IN_CLOUD` fallback | `Q` / double right-click ability |

### How `ON_DEVICE` and `IN_CLOUD` Paths Work

1. **Initialization Order (`src/firebase/index.ts`):**  
   `Firebase App` → `App Check` → `Authentication` → `Firestore` → `Firebase AI Logic` (`getAI(app, { backend: new GoogleAIBackend(), useLimitedUseAppCheckTokens: true })`).
2. **User-Activated On-Device Setup:**  
   When the player presses `Q`, `PlayerCompanionService.interpretAction()` calls `model.initializeDeviceModel()` (reporting download progress if a model download occurs) before calling `model.generateContent()`.
3. **Runtime Source Detection:**  
   `normalizeInferenceSource()` inspects `result.response.inferenceSource` (`InferenceSource.ON_DEVICE` vs `InferenceSource.IN_CLOUD`), logs it to the browser Console, and updates the HUD (`ON-DEVICE` or `CLOUD FALLBACK`).

---

## Technologies Used

- **Frontend & Game Engine:** React 18, TypeScript, Vite 8, Phaser 3.90, Lucide React
- **AI & Backend:** Firebase JS SDK (`firebase/ai`, `firebase/app-check`, `firebase/auth`, `firebase/firestore`, `firebase/database`, `firebase/remote-config`)
- **Models:** Gemini 3 Flash (`gemini-3-flash-preview` via Gemini Developer API) & Chrome Built-in AI (on-device)

---

## Installation & Environment Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` (never commit `.env.local`):

```bash
cp .env.example .env.local
```

Fill in your Firebase project configuration in `.env.local`:

| Variable | Required | Description |
|---|---|---|
| `VITE_FIREBASE_API_KEY` | Yes | Firebase Web API Key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Yes | Firebase Auth domain (`<project>.firebaseapp.com`) |
| `VITE_FIREBASE_PROJECT_ID` | Yes | Firebase Project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Yes | Firebase Storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Yes | Firebase Messaging sender ID |
| `VITE_FIREBASE_APP_ID` | Yes | Firebase Web App ID |
| `VITE_FIREBASE_DATABASE_URL` | Optional | Realtime Database URL |
| `VITE_RECAPTCHA_SITE_KEY` | Production | reCAPTCHA v3 or Enterprise site key for App Check |
| `VITE_APPCHECK_PROVIDER` | Optional | `v3` (default) or `enterprise` |
| `VITE_APPCHECK_DEBUG_TOKEN` | Dev Recommended | App Check debug token UUID registered in Firebase Console |

---

## Local Development

```bash
# Typecheck
npx tsc --noEmit

# Production build
npm run build

# Start Vite dev server
npm run dev
```

Open **http://localhost:5173/** in Chrome.

### Controls

| Input | Action |
|---|---|
| `W A S D` | Move character |
| `Shift` | Sprint |
| `E` / Right-click | Interact with Rift Altar (Cloud AI Game Master) |
| `Q` / Double right-click | Cast Veil Strike (Hybrid On-Device / Cloud Fallback Companion) |
| `Esc` | Close interaction panel |

### Local App Check Setup

1. Start `npm run dev` and open Chrome DevTools Console.
2. On first load, Firebase logs a debug token UUID (`Firebase App Check debug token: <uuid>`).
3. Register that UUID in **Firebase Console → App Check → Apps → Manage debug tokens** (and optionally store it in `.env.local` as `VITE_APPCHECK_DEBUG_TOKEN`).

---

## Demo Video

- **Demo Video:** _[Add YouTube / Loom / Google Drive demo video link here before final submission]_

---

## Repository & Submission Information

- **Hackathon:** Google #BuildHybridAI 2026
- **Project Title:** Hybrid AI Game Master for Real-Time Multiplayer RPGs
- **Product:** VEILBREAK — Echoes Beyond the Rift
- **Repository:** https://github.com/NIDIA-21/Veilbreak-Hybrid-AI.git
- **License:** [Apache License 2.0](LICENSE)
