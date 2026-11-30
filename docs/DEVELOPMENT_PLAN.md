# VEILBREAK — Development Plan

## Phase 1 — Foundation ✅ (Current)

**Goal**: Working local prototype with clean Firebase-ready architecture.

- [x] Project scaffolding (Vite + React + TypeScript + Phaser 3)
- [x] Firebase service modules (config, auth, firestore, realtime)
- [x] Hybrid AI service stubs (playerCompanion, gameMaster, inferenceMonitor)
- [x] Landing page (atmospheric design, menu)
- [x] Phaser 3 game world (medieval settlement, procedural art)
- [x] Player movement (WASD + sprint + smooth velocity)
- [x] Collision detection + environmental boundaries
- [x] Camera follow
- [x] Interaction system (Rift Altar — E key)
- [x] Game HUD (portrait, bars, abilities, party, objectives, AI panel)
- [x] Notification system
- [x] TypeScript strict mode
- [x] Firebase MCP server configured

---

## Phase 2 — Firebase Integration 🔄 (Next)

**Goal**: Live Firebase backend with verified hybrid AI inference.

### 2.1 Firebase Project Setup
- [ ] User creates Firebase project in console
- [ ] Enable: Authentication, Firestore, Realtime Database
- [ ] Enable Firebase AI Logic (Gemini API)
- [ ] Add `.env.local` credentials
- [ ] Test Firebase initialisation

### 2.2 Authentication
- [ ] Anonymous sign-in on game entry
- [ ] Google sign-in for persistent profiles
- [ ] Presence system (online/offline) via RTDB

### 2.3 Multiplayer Rooms
- [ ] Create Game → Firestore room document
- [ ] Join Game → room lookup + RTDB player join
- [ ] Real-time player position sync via RTDB
- [ ] Party panel showing live player health/status

### 2.4 On-Device AI (Player Companion)
- [ ] Enable Firebase AI Logic in console
- [ ] Load `gemini-nano-on-device` with `PREFER_ON_DEVICE`
- [ ] Test model availability in browser
- [ ] Wire playerCompanion to real inference
- [ ] Show verified on-device status in AI panel

### 2.5 Cloud AI (Game Master)
- [ ] Configure `gemini-2.0-flash` with `ONLY_IN_CLOUD`
- [ ] Multi-turn narrative context window
- [ ] NPC dialogue generation
- [ ] World event broadcasting via Firestore

### 2.6 App Check
- [ ] Register reCAPTCHA v3 site key
- [ ] Enable App Check enforcement in console

### 2.7 Firebase Security Rules
- [ ] Firestore rules: users can only read/write their own player doc
- [ ] RTDB rules: room members can write their own player state
- [ ] Rules unit tests

---

## Phase 3 — Game Expansion 🗓

**Goal**: Full game loop with combat, multiple scenes, and richer AI narratives.

### 3.1 Additional Game Scenes
- [ ] Dungeon interior scene (dark temple)
- [ ] Rift dimension scene (beyond the veil)
- [ ] Scene transitions with Phaser cameras

### 3.2 Combat System
- [ ] Enemy entities with Phaser physics
- [ ] Player ability animations
- [ ] Health/damage system
- [ ] Enemy AI pathfinding (A*)

### 3.3 Character Classes
- [ ] Void Striker — melee burst damage
- [ ] Rift Warden — tanking + shield abilities
- [ ] Shadow Blade — stealth + critical hits
- [ ] Arcane Sentinel — ranged + area control

### 3.4 Inventory & Progression
- [ ] Item system (weapons, relics, artifacts)
- [ ] XP and level-up
- [ ] Skill tree per class

### 3.5 AI Game Master Expansion
- [ ] Procedural quest generation
- [ ] Branching NPC dialogue trees
- [ ] Dynamic world event calendar
- [ ] Multiplayer narrative sync (all players receive same GM events)

---

## Phase 4 — Polish & Hackathon Submission 🏆

- [ ] Sound effects and ambient audio
- [ ] Additional environmental art
- [ ] Mobile touch controls (virtual joystick)
- [ ] Performance optimisation
- [ ] Firebase Hosting deployment
- [ ] Demo video recording
- [ ] Hackathon submission writeup

---

## Known Limitations (Phase 1)

| Item | Status | Notes |
|------|--------|-------|
| Firebase live | ⚠️ Not configured | Requires user to add .env.local |
| Hybrid AI inference | ⚠️ Demo stubs | Operational once Firebase configured |
| Multiplayer | ⚠️ Demo only | Phase 2 |
| On-device model | ⚠️ Not loaded | Phase 2 |
| Combat | ❌ Not implemented | Phase 3 |
| Multiple scenes | ❌ Not implemented | Phase 3 |
