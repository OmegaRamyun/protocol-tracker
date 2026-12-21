# The Protocol Census: Live Tracker

**1,076 distinct video games with "Protocol" in the title** as of December 15, 2026, up 86 since November 15. 695 have a verified release year, and 81% of those came out in 2025–2026.

- **Live page:** https://omegaramyun.github.io/protocol-tracker/
- **Full write-up:** [*Mustache Protocol* and the Games Named "Protocol"](https://docs.google.com/document/d/1-pCFwvh0G_d-DeDt8cfiWnryCUuiveFBFTdkX5Bl7TQ/edit?usp=sharing) (Google Docs)
- **Methodology:** https://omegaramyun.github.io/protocol-tracker/methodology.html

Google's *Mustache Protocol*, made with Henry Cavill for Movember, is the most visible Protocol game of 2026. The census asks how crowded that shelf already was.

## How it works

- **Verified census** (November 15, 2026 baseline: 990; December 13 refresh: 1,075; December 15: 1,076), deduplicated across itch.io, Steam, Game Jolt, the App Store, and Google Play. It is a floor, not a total: itch.io search caps results, Google Play has no public search API and was not re-checked in December, and 332 titles have no verified release year.
- **Store sweeps** every six hours check Steam, itch.io, and App Store search for Protocol-titled games, deduplicated against the census. New matches appear on the page as **candidate sightings, pending census verification**. Candidates join the verified count only after hand verification.
- Every sweep that finds something new is committed here, so the sighting history is public and auditable.

## Data

| File | What it holds |
| :--- | :--- |
| `census.csv` / `census.json` | The full verified census: every title with year, platforms, and date first counted |
| `partner-words.csv` | Words paired with "Protocol" in census titles, before 2025 vs 2025–2026 (re-derivable from `census.csv`) |
| `control-words.csv` | Steam title-match counts for Protocol, Directive, and Initiative |
| `stats.json` | Curated figures that can't be derived from the census (AI-disclosure audit, baseline, *Mustache Protocol* facts); schema in `stats.schema.md` |
| `data.json` | Latest sweep output (last swept, candidate sightings) |
| `infographic.jpg` | One-page summary graphic (December 13 snapshot), free to republish with credit |

Platform presences at December 15, 2026: itch.io 449, Steam 408, Game Jolt 138, App Store 60 (overlapping; each game counted once in the total).

## How the page is built

A static site served by GitHub Pages from `main`. `index.html` holds a no-JavaScript fallback snapshot; at load, `app.js` fetches the data files above and redraws every figure, so updating the data updates the page with no HTML edits.

## Citing

Please credit "The Protocol Census" and link the live page.

>Protocol
