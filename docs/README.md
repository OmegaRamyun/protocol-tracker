# Redesign context bundle (Census V3)

For another agent/model redesigning the site. Start with `../census-v3.json` (machine-readable full stats/methods) and `../v3.html`.

- `census-v3.md` — V3 draft document: headline numbers, methods, controls, cliff, protest, caveats, weakest links.
- `census-v3-stats.json` — verified V2→V3 statistics block.
- `judging-summary.json` — manual judging aggregates (itch 280 borderline; Steam silent 240). No raw covers.
- `detector-aggregates.json` — Mesmer text (results5), Mesmer image itch (results6), Mesmer image Steam (results7) aggregates only.
- `raiw-summary.md` — RAIW cover pass summary.
- `disclosure-readme.md` — disclosure tooling readme.
- `copypasta-and-prompts.md` — 1/4 posts + infographic prompts.
- Posters: `../images/census-v3-post-1..4.jpg` (downloads on v3.html).
- `per-game-rows.csv` / `per-game-rows.json` — sanitized per-game rows (1,934: itch.io 1,543 + Steam 391 disclosure lanes of 2,193 census): title, store, year, disclosure state, Mesmer text (itch, n=1,188), Mesmer image + RAIW (n=1,745), itch judging category/verdict (280) and Steam silent verdicts (239: 50 machine/189 unsure/0 human; one game was not given an estimate). No covers, no cover filenames, no descriptions. Blank = not scored, never zero.

Not included: raw covers (explicitly excluded), crawl corpora/descriptions, cover filenames.
Caveats: detector scores are evidence, not verdicts; ~38% artwork FPR on Mesmer image; editable store assets; differing denominators.
