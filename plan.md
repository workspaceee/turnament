# plan.md — CS2 Tournament Control (Local Admin Panel)

## 1) Objectives
- Prove the **core workflow** end-to-end: *bracket integrity + veto → server launch via RCON/MatchZy → live results → confirm → auto-advance*, without auth on Windows localhost.
- Deliver a **V1 admin panel** (Desktop UI) with: teams/players, editable single/double-elim brackets, map veto, servers+RCON console, match lifecycle, results confirmation, audit+undo, JSON export/import.
- Ensure reliability: deterministic recompute, cascade preview/reset, resilient async RCON, webhook ingestion, real-time UI updates.

## 2) Implementation Steps

### Phase 1 — Core POC (Isolation, must pass before V1) — Status: COMPLETED (19 core tests pass, fake RCON server)
**Goal:** de-risk hardest parts (RCON, bracket recompute/cascade, veto engine, webhook ingestion).

**Web search / best-practice checks**
- Confirm CS2 Source RCON quirks: `-usercon`, multi-packet responses, reconnect behavior.
- Confirm MatchZy API/commands/events: `matchzy_loadmatch_url`, payload format, event names.

**POC-1: Async Source RCON client (Python)**
- Implement minimal async client: persistent TCP, auth, command queue+lock, multi-packet gather, timeouts, reconnect backoff, auth-failure lock.
- Build **protocol test harness**: a small fake RCON server (Python) to simulate partial/multi packets, disconnects, wrong password.
- Add polling loop (`status`) + broadcast command runner.

**POC-2: Bracket engine**
- Data model for slots: `source={seed|winner_of|loser_of|manual}`, `team_id`, `locked`.
- Deterministic `recompute(stage)` that resolves teams for all matches.
- Implement mutations: set score/winner, walkover/withdraw, swap seeds, manual override + lock.
- Implement **cascade preview**: detect downstream matches impacted; apply reset strategy (clear teams/scores unless locked).
- Unit tests for: byes, non-power-of-2, double elim routing, “edit earlier result after downstream played”.

**POC-3: Veto engine**
- Templates: BO1/BO3/BO5 (Premier-style), coin toss / higher seed.
- Enforce valid actions, track remaining maps, side-choice rules, timer events (no autopick).
- Unit tests: complete flows + invalid attempts + side-choice correctness.

**POC-4: MatchZy bridge (HTTP only, no UI)**
- Endpoint: serve match config JSON by match id (for `matchzy_loadmatch_url`).
- Webhook: ingest events (`map_result`, `series_end`, optionally `round_end`) → update match/map state.
- “Suggest result” state requiring explicit admin confirmation.

**Phase 1 user stories**
1. As an admin, I can run a script to send RCON commands and see correct multi-packet responses and reconnect behavior.
2. As an admin, I can generate a bracket with byes and recompute participants deterministically after edits.
3. As an admin, I can change a past match result and see a preview of which downstream matches will be reset.
4. As an admin, I can complete a BO3 veto and obtain final map order + side-choice requirements.
5. As an admin, I can POST a MatchZy `series_end` event and see the backend mark a match as “needs confirmation”.

---

### Phase 2 — V1 App Development (FastAPI + React + MongoDB) — Status: COMPLETED (testing iteration 1 + tests/e2e_flow.py)
**Goal:** build the full local admin panel around proven POC modules.

**Backend (FastAPI)**
- Mongo models/collections: tournaments, stages, teams, players, matches, map_games, veto_sessions, servers, audit_events.
- REST API for CRUD + actions (bracket mutations, veto actions, server actions, result confirmation).
- WebSocket hub: push server status, match/veto updates, bracket recompute diffs.
- Encryption: store RCON passwords encrypted with local `.env` key.
- Audit log: append-only events; implement **undo last action** for bracket/match edits.

**Frontend (React, Desktop-first, dark CS2 style)**
- Main pages: Tournament Dashboard, Teams/Players, Bracket view/editor, Match detail (veto + maps + actions), Servers (tiles + console), Overlays.
- Bracket UI: SVG/CSS grid, match cards, drag/drop seeding, inline score edit, “cascade preview” modal.
- Veto UI: step-by-step actions, timer indicator + sound, organizer control.
- Server/RCON UI: persistent console with history, buttons (pause/unpause, warmup, knife, changelevel, restore backup list, restart, say, tv_record, password), hold-to-confirm for dangerous.
- Ctrl+K command palette for frequent actions.

**V1 overlays (read-only pages)**
- Bracket overlay, veto overlay, match scoreboard overlay (WebSocket-driven).

**Phase 2 user stories**
1. As an admin, I can create/import teams and players (CSV/paste) and assign seeds via drag/drop.
2. As an admin, I can start a tournament and see a generated single/double elimination bracket with byes.
3. As an admin, I can run veto for a match and then launch the match on a chosen server.
4. As an admin, I can monitor server tiles and use one-click RCON actions without typing commands.
5. As an admin, I can confirm a finished series result and the bracket auto-advances correctly.

**End of Phase 2: one round of E2E testing**
- E2E flow: create tournament → seed → start bracket → veto → assign server → simulate MatchZy webhook → confirm result → verify auto-advance.

---

### Phase 3 — Hardening + Feature Expansion — Status: MOSTLY DONE (undo, export/import w/o secrets, broadcast, backups restore, overlays, cascade keep/reset). Real CS2/MatchZy servers NOT verified.
**Reliability & UX**
- Improve conflict handling: `version` field optimistic locking on match edits.
- Better cascade tools: selective reset, manual lock indicators, “recompute now” button.
- Server health: backoff tuning, auth-failure guidance (`-usercon` hint), safer reconnect.
- Round backup UX: list/restore flow, keep paused after restore.

**Data portability**
- Tournament JSON export/import (no secrets by default), optional “include encrypted secrets”.
- Auto-snapshot before destructive operations.

**MatchZy deepening (optional but recommended)**
- Implement “load match URL” helper + verify config variables.
- Map-by-map lifecycle sync; demo path capture.

**Phase 3 user stories**
1. As an admin, I can undo the last bracket mutation and all dependent state reverts safely.
2. As an admin, I can export a tournament to JSON and import it on another PC.
3. As an admin, I can restore a round backup via UI and trust that the match remains paused afterward.
4. As an admin, I can run multiple servers and broadcast common commands to all.
5. As an admin, I can open an overlay link in OBS and see live updates with no manual refresh.

**End of Phase 3: one round of E2E regression testing**
- Multi-server scenarios, disconnects, wrong passwords, downstream reset, undo, import/export.

---

### Phase 4 — Packaging, Polish, Ops — Status: COMPLETED in code, Windows run NOT verified on a real PC (windows/setup.bat + start.bat, FastAPI serves build via SERVE_FRONTEND_DIR (verified on Linux only), 32-team DE perf ok ~0.15s/result, tournament archive = soft delete)
- Windows-first run: `start.bat`, environment checks, Mongo service guidance, seed demo data.
- Logs/diagnostics page (RCON errors, webhook errors, last events).
- Performance pass for large brackets (up to 32 teams) and many WebSocket clients.

**Phase 4 user stories**
1. As an admin, I can unzip and run `start.bat` and have the app open at `localhost` reliably.
2. As an admin, I can see clear diagnostics when a server rejects RCON auth.
3. As an admin, I can run a full 16–32 team bracket without UI lag.
4. As an admin, I can safely update the app without losing tournaments.
5. As an admin, I can keep an archive of past tournaments and reopen them later.

## 3) Status / Next Actions
- Testing iterations 1-2 + manual UI checks: veto BO3 with side choice, result -> advance (incl. 3rd place), cascade apply, undo, swap, MatchZy pending banner, RCON console/backups, archive, diagnostics — all passing.
- Not verified: real CS2 server RCON, real MatchZy plugin payloads/networking, Windows .bat scripts.
- Next: user runs on Windows with a real server; captain veto links; tournament-wide OBS ticker.

## Design update (user request)
- Palette switched to black + orange: near-black warm surfaces, primary orange `24 96% 54%`, accent amber `36 100% 60%`; CT keeps a muted steel blue only for side badges.
- Page headers redesigned (no boxed glow): title + subtitle, bottom divider with orange accent line. Status pills, sidebar, logo, progress bars, CTA gradients moved to orange.

## Phase: Large-screen Veto Show (Status: COMPLETED — pending user review)
- Real CS2 map art in /frontend/public/maps (backgrounds + emblems; sourced from community repos ghostcap-gaming/cs2-map-images & MurkyYT/cs2-map-icons — Valve game assets, licensing not verified)
- New route /show/veto/:mid (no shell, 16:9 big screen): board of map posters, team header, timer, step timeline
- Full-screen takeover animation per step: BAN (red slash), PICK (orange), SIDE (CT/T split), DECIDER, intro; final "Карты матча" lineup
- Live updates via WebSocket + 4s poll; synthesized sound (toggle); fullscreen button; auto-hiding cursor/controls; reduced-motion respected
- Admin MapTile uses real art; VetoPanel done block uses match.maps
- Buttons: "Вето на большой экран" on match page, link on Overlays page

## Bugfix: BO3 result could not be saved mid-series (COMPLETED)
- Cause: dialog only allowed saving a decided series (BO3 needs 2 map wins)
- Added POST /api/matches/{id}/progress (saves partial map scores, match -> live, no bracket change)
- ResultDialog: "Сохранить текущий счёт" button + clearer hint; testing iteration_4: 100%

## Phase: Full design overhaul (user request, Nov 2026) — Status: COMPLETED (tested iteration_5, 100%)
- Typography fixed: Manrope (display, Cyrillic) + IBM Plex Sans (body) + JetBrains Mono; fixed scale classes in index.css (.t-page/.t-h2/.t-section/.t-card/.t-label/.eyebrow/.t-kpi/.t-score/.t-meta); Space Grotesk (no Cyrillic) removed
- Cool-neutral dark surfaces, orange primary kept, semantic live/success/warning tokens, styled native selects (.select-native)
- Offline emblem set: 24 team emblems (emblem:<id> in team.logo) + 26 player avatars (avatar:<id> in player.avatar, backend PlayerIn.avatar added) — src/lib/emblems.jsx; pickers in common.jsx
- Shell: tournament switcher, grouped nav, page context topbar; new /t/:tid/settings page (section nav, map art pool, sticky save bar, danger zone) replaces settings dialog
- Dashboard workflow stepper; Teams as cards with rosters + avatars; Team editor with emblem/avatar pickers; Match control center with stepper + "Параметры матча"; bracket cards redesigned; servers/RCON header
- Env: backend/.env and frontend/.env were missing in checkout (gitignored) — recreated with standard local values

## Phase: Text-fit polish + real RCON server check (Nov 2026) — COMPLETED (iteration_7, 100%)
- Long names: line-clamp/truncate + tooltips everywhere (header, match, veto, show-veto, overlays, dialogs grid min-w-0)
- RCON: server-side rejections ("Unknown command") now = error; warnings (backups disabled); POST /servers/{id}/probe capabilities (metamod/css/matchzy/gotv/backups/workshop-blocker), cached when offline; launch blocked if server offline or MatchZy missing
- User server FSHOST game1 37.187.138.61:10220 added; verified online: all commands OK; no MatchZy, GOTV off, backups off, workshop blocked; hosting auto-stops when idle
- tests/fake_cs2_server.py has "fshost" replica mode
