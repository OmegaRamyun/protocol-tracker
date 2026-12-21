# The Protocol Census: Live Tracker

**1,079 distinct video games with "Protocol" in the title** as of December 21, 2026, up 89 since November 15. 830 have a known release year, and 82% of those came out in 2025–2026.

- **Live page:** https://omegaramyun.github.io/protocol-tracker/
- **Full write-up:** [*Mustache Protocol* and the Games Named "Protocol"](https://omegaramyun.github.io/protocol-tracker/writeup.html) (also as [`writeup.md`](writeup.md))
- **Methodology:** https://omegaramyun.github.io/protocol-tracker/methodology.html

Google's *Mustache Protocol*, made with Henry Cavill for Movember, is the most visible Protocol game of 2026. The census asks how crowded that shelf already was.

## How it works

- **Verified census** (November 15, 2026 baseline: 990; December 13 refresh: 1,075; December 15: 1,076; December 21: 1,079), deduplicated across itch.io, Steam, Game Jolt, the App Store, and Google Play. It is a floor, not a total: itch.io search caps results, Google Play has no public search API (a manual search on December 13 found more titles that are still waiting to be verified), and 201 titles are not out yet and 48 more have no release year that could be found.
- **Store sweeps** every six hours check Steam, itch.io, and App Store search for Protocol-titled games, deduplicated against the census. New matches are listed on the page as **possible new games** until they are verified. Candidates join the verified count only after hand verification.
- Every sweep that finds something new is committed here, so the sighting history is public and auditable.

## Data

| File | What it holds |
| :--- | :--- |
| `census.csv` / `census.json` | The full verified census: every title with year, platforms, and date first counted. `status` marks games that aren't out yet, and `year_from` marks years worked out from the order of itch.io's page list |
| `partner-words.csv` | Words paired with "Protocol" in census titles, before 2025 vs 2025–2026 (re-derivable from `census.csv`) |
| `similar-words.csv` | Steam games by release year for Protocol and 33 other title words, counted December 21, 2026 |
| `itch-words.csv` | itch.io pages and accounts using the same words in a page address, 2019–2024 and 2025–2026, counted December 21, 2026 |
| `control-words.csv` | The earlier one-day count for Protocol, Directive, and Initiative (December 13), used in the write-up |
| `stats.json` | Curated figures that can't be derived from the census (AI-disclosure audit, baseline, *Mustache Protocol* facts); schema in `stats.schema.md` |
| `data.json` | Latest sweep output (last swept, candidate sightings) |
| `infographic.jpg` | One-page summary graphic (December 21 snapshot), free to republish with credit. The write-up uses the December 13 version in `images/` |

Platform presences at December 21, 2026: itch.io 452, Steam 408, Game Jolt 138, App Store 60 (overlapping; each game counted once in the total).

## How the page is built

A static site served by GitHub Pages from `main`. `index.html` holds a no-JavaScript fallback snapshot; at load, `app.js` fetches the data files above and updates every figure, so updating the data updates the page with no HTML edits.

The charts are plain HTML, drawn by `styles.css`. One oval is always one game: filled if its release year is known, empty if it isn't out yet or no year was found. Fonts are self-hosted in `fonts/` (Archivo and Source Serif 4, both under the SIL Open Font License).

When `infographic.jpg` changes, also change the `?v=` date on the `og:image` and `twitter:image` tags in `index.html` and `methodology.html`. Apps save link previews by image address, so an unchanged address keeps showing the old picture.

Searches can be linked: `?q=neon&store=Steam&year=2026#explorer`.

## Citing

Please credit "The Protocol Census" and link the live page.

>Protocol
