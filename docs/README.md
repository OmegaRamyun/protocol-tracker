# Census V3 research

The files behind version 3. The site shows them on its [research page](https://omegaramyun.github.io/protocol-tracker/research.html), which is built from `detector-aggregates.json`, `judging-summary.json` and `raiw-summary.md`. `../census-v3.json` holds the full stats and methods.

- `census-v3.md` — V3 draft document: headline numbers, methods, controls, cliff, protest, caveats, weakest links.
- `census-v3-stats.json` — verified V2→V3 statistics block.
- `judging-summary.json` — estimates by eye, totals (itch 280 borderline; Steam silent 239 of 240). No raw covers.
- `detector-aggregates.json` — Mesmer text (results5), Mesmer image itch (results6), Mesmer image Steam (results7) aggregates only.
- `raiw-summary.md` — RAIW cover pass summary.
- `disclosure-readme.md` — disclosure tooling readme.
- `copypasta-and-prompts.md` — 1/4 posts + infographic prompts.
- Posters: `../images/census-v3-post-1..4.jpg` (downloads on the front page).
- `per-game-rows.csv` / `per-game-rows.json` — 1,934 games (itch.io 1,543 + Steam 391) with title, link, year, what the page declares, what each detector scored, and one person's estimate by eye for 280 itch.io and 239 Steam games. **A detector score or an estimate by eye doesn't show how a game was made, and both can be wrong.** Detector columns are named for their detector; `estimate_by_eye` is the person's. Blank = not scored or not looked at, never zero. Mesmer text scores are itch.io only (n=1,188). Steam: 50 look machine-made, 189 unsure, 0 look human-made, and one game was not given an estimate. The JSON explains every column.

Not included (internal/large): raw covers, cover filenames, crawl corpora and descriptions, Steam's game-by-game text scores.
Caveats: detector scores and estimates by eye are evidence, not verdicts; the itch.io estimates (51–62% for every year, 64–74% for 2026) extend by-eye estimates to games with similar Mesmer scores; ~38% artwork FPR on Mesmer image; editable store assets; differing denominators.
