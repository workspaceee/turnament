# CS2 Tournament Control — PRD
CS2 LAN tournament admin (FastAPI + React + MongoDB, Russian UI, no auth): tournaments, single/double elim brackets, veto, RCON/MatchZy launch, live results, OBS overlays.

## Design overhaul (done, Nov 2026)
- Dark esports theme, fixed type scale (Manrope / IBM Plex Sans / JetBrains Mono)
- 24 team emblems + 26 player avatars (offline SVG, src/lib/emblems.jsx)
- New tournament settings page, redesigned shell, dashboard stepper, teams cards, match control center, bracket, servers/RCON
- Tested: iteration_5 — 100% frontend pass
