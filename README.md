# The Protocol Census — Live Tracker

**1,076 distinct video games with "Protocol" in the title** as of December 15, 2026 — up 86 since November 15. 695 released; 81% of released titles came out in 2025–2026.

Live page: https://omegaramyun.github.io/protocol-tracker/

Companion to the article *Mustache Protocol and the 1,076 Games Named "Protocol"* — Henry Cavill's Google/Gemini-built Movember game is the most visible Protocol game of 2026. You're the star of a phenomenon nobody saw coming.

## How it works

- **Verified census** (Nov 15, 2026 baseline: 990; Dec 13, 2026 refresh: 1,075; Dec 15, 2026: 1,076) — deduplicated across itch.io, Steam, Game Jolt, the App Store, and Google Play. A floor, not a total: itch.io search caps results, Google Play has no public search API and was not re-checked in December, and 332 titles have no verified release year.
- **Store sweeps** every six hours check Steam, itch.io, and App Store search for Protocol-titled games, deduplicated against the census baseline. New matches appear on the page as **candidate sightings — pending census verification**. Candidates join the verified count only after hand verification.
- Every sweep that finds something new is committed here, so the sighting history is public and auditable.

## Data

- `census.csv` / `census.json` — the full verified census: all 1,076 titles with year, platforms, and date first counted.
- `partner-words.csv` — words paired with "Protocol" in census titles, before 2025 vs 2025–2026 (re-derivable from census.csv).
- `data.json` — latest sweep output (last swept, candidate sightings).
- Platform presences at Dec 15, 2026: itch.io 449, Steam 408, Game Jolt 138, App Store 60 (overlap; counted once in the total).

>Protocol
