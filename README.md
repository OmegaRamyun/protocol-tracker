# The Protocol Census: Live Tracker

**2,184 distinct video games with "Protocol" in the title** as of December 22, 2026, up from 1,079 the day before thanks to a [recount of all of itch.io](https://omegaramyun.github.io/protocol-tracker/recount.html). 1,935 have a known release year, and 82% of those came out in 2025–2026.

- **Live page:** https://omegaramyun.github.io/protocol-tracker/
- **Full write-up:** [*Mustache Protocol* and the Games Named "Protocol"](https://omegaramyun.github.io/protocol-tracker/writeup.html) (also as [`writeup.md`](writeup.md))
- **The recount:** [Census Protocol 2](https://omegaramyun.github.io/protocol-tracker/recount.html), December 22, 2026
- **Methodology:** https://omegaramyun.github.io/protocol-tracker/methodology.html

Google's *Mustache Protocol*, made with Henry Cavill for Movember, is the most visible Protocol game of 2026. The census asks how crowded that shelf already was.

## How it works

- **The census** (November 15, 2026 baseline: 990; December 13 refresh: 1,075; December 15: 1,076; December 21: 1,079; December 22 recount: 2,184), deduplicated across itch.io, Steam, Game Jolt, the App Store, and Google Play. It is a floor, not a total: the recount found itch.io games by the word in their address, which about one in ten lacks, and Google Play has no public search API (a manual search on December 13 found more titles that are still waiting to be verified), and 201 titles are not out yet and 48 more have no release year that could be found.
- **Store sweeps** every six hours check Steam, itch.io, and App Store search for Protocol-titled games, deduplicated against the census. New matches are listed on the page as **possible new games** until they are verified. Candidates join the count only after they have been checked.
- Every sweep that finds something new is committed here, so the sighting history is public and auditable.

## Data

| File | What it holds |
| :--- | :--- |
| `census.csv` / `census.json` | The full census: every title with year, platforms, and date first counted. `status` marks games that aren't out yet, and `year_from` marks years worked out from the order of itch.io's page list. `checked` marks games confirmed by web search instead of by opening the page |
| `partner-words.csv` | Words paired with "Protocol" in census titles, before 2025 vs 2025–2026 (re-derivable from `census.csv`) |
| `similar-words.csv` | Steam games by release year for Protocol and 33 other title words, counted December 21, 2026 |
| `itch-words.csv` | itch.io pages and accounts using the same words in a page address, 2019–2024 and 2025–2026, counted December 21, 2026 |
| `itch-all-words.csv` | Every word used by at least 100 itch.io accounts in 2019–2024 (3,025 words), ranked by its rise in 2025–2026 |
| `itch-recount.csv` | All 1,946 itch.io pages with "Protocol" in the address, and why each was or wasn't counted |
| `control-words.csv` | The earlier one-day count for Protocol, Directive, and Initiative (December 13), used in the write-up |
| `stats.json` | Curated figures that can't be derived from the census (AI-disclosure audit, baseline, *Mustache Protocol* facts); schema in `stats.schema.md` |
| `data.json` | Latest sweep output (last swept, candidate sightings) |
| `infographic.jpg` | One-page summary graphic (December 22 snapshot), free to republish with credit. The write-up uses the December 13 version in `images/` |

Platform presences at December 22, 2026: itch.io 1,564, Steam 414, Game Jolt 138, App Store 60 (overlapping; each game counted once in the total).

## How the page is built

A static site served by GitHub Pages from `main`. `index.html` holds a no-JavaScript fallback snapshot; at load, `app.js` fetches the data files above and updates every figure, so updating the data updates the page with no HTML edits.

The charts are plain HTML, drawn by `styles.css`. One oval is always one game: filled if its release year is known, empty if it isn't out yet or no year was found. Fonts are self-hosted in `fonts/` (Archivo and Source Serif 4, both under the SIL Open Font License).

When `infographic.jpg` changes, also change the `?v=` date on the `og:image` and `twitter:image` tags in `index.html`, `methodology.html` and `recount.html`. Apps save link previews by image address, so an unchanged address keeps showing the old picture.

When `styles.css` or `app.js` changes, change its `?v=` in every HTML file too. Browsers keep saved copies for ten minutes, and a new page with an old stylesheet looks broken.

Searches can be linked: `?q=neon&store=Steam&year=2026#explorer`.

## Citing

Please credit "The Protocol Census" and link the live page.

>Protocol
