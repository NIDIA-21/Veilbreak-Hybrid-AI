# VEILBREAK — System Architecture

## Overview

VEILBREAK is built on a layered architecture separating the real-time game engine, Firebase backend, and AI inference layers.

```
┌─────────────────────────────────────────────────────────────┐
│                      Browser / Client                        │
│                                                             │
│  ┌──────────────┐    ┌────────────────────────────────────┐ │
│  │  React UI    │    │        Phaser 3 Game Engine        │ │
│  │  (HUD, Menu) │◄──►│  (MainScene, BootScene, entities)  │ │
│  └──────┬───────┘    └────────────┬───────────────────────┘ │
│         │                        │                          │
│         └──────────┬─────────────┘                          │
│                    │  GameBridge                            │
│                    │                                        │
│  ┌─────────────────▼─────────────────────────────────────┐  │
│  │               Firebase AI Logic                        │  │
│  │                                                        │  │
│  │  ┌─────────────────────────┐  ┌──────────────────────┐│  │
│  │  │  On-Device Companion    │  │  Cloud Game Master   ││  │
│  │  │  (PREFER_ON_DEVICE)     │  │  (ONLY_IN_CLOUD)     ││  │
│  │  │  Gemini Nano            │  │  Gemini Flash        ││  │
│  │  └─────────────────────────┘  └──────────────────────┘│  │
│  └────────────────────────────────────────────────────────┘  │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Firebase Backend                         │   │
│  │  Auth · Firestore · Realtime DB · App Check · RC     │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

## Module Responsibilities

### Game Engine (`src/game/`)
- **BootScene**: Asset generation and loading screen
- **MainScene**: World rendering, player movement, collision, interactions
- **GameBridge**: Clean API between React state and Phaser scene

### Firebase Layer (`src/firebase/`)
- **config.ts**: Conditional initialisation — graceful no-op when unconfigured
- **auth.ts**: Anonymous + Google auth, presence tracking
- **firestore.ts**: Game rooms, player profiles, narrative events
- **realtime.ts**: Low-latency position sync via RTDB

### AI Inference Layer (`src/services/ai/`)
- **playerCompanion.ts**: PREFER_ON_DEVICE — fast private guidance
- **gameMaster.ts**: ONLY_IN_CLOUD — rich Gemini Flash narratives
- **inferenceMonitor.ts**: Tracks and reports verified inference states

### React UI (`src/components/`, `src/pages/`)
- **Home.tsx**: Landing page with procedural SVG background
- **GameRoom.tsx**: Root game container, wires all systems together
- **GameHUD.tsx**: Character portrait, bars, abilities, party, objectives, AI status
- **InteractionPanel.tsx**: In-world object discovery modal
- **NotificationToast.tsx**: GM event and system notifications

## Data Flow

```
Player Input (Keyboard)
    ↓
Phaser MainScene (movement, collision)
    ↓
GameBridge.onPlayerMove / onInteract / onAbility
    ↓
GameRoom.tsx (React state updates)
    ↓
├── HUD re-render (health, energy, objectives)
├── AI services (companion / GM story events)
├── Firebase RTDB (position sync — Phase 2)
└── Firestore (narrative events — Phase 2)
```

## Multiplayer Architecture (Phase 2)

```
Player A ──► RTDB ──► Player B
              │
              └──► Firestore (narrative log)
                        │
                        └──► Cloud GM (Gemini Flash)
                                  │
                                  └──► All clients (broadcast event)
```

## Security Architecture

- All Firebase credentials loaded from environment variables only
- `.env.local` never committed (enforced in `.gitignore`)
- Firebase Security Rules will enforce per-user data isolation
- App Check prevents unauthorized API access
- On-device inference runs entirely client-side (no data leaves device)
