# disclosure (Blood) — AI-disclosure checker for the Protocol census

Prototype, Dec 28 2026. Declared disclosure only; never a judgement
about undeclared use. Nothing here modifies census/tracker/cron.

## Use

    ./disclosure --controls --urls urls.tsv

`urls.tsv`: one per line, `title<TAB>url` or bare URL (Steam app pages,
itch.io game pages). Output: one JSON object per page
`{url, store, state, class, excerpt}` then a summary line.
States: `disclosed` (class live / pre-generated / unspecified by
keywords in the disclosure text), `not-disclosed` (game page, no
disclosure), `no-ai-declared` (itch "No generative AI was used"),
`unknown` (fetch failed or no game-page markers — age gate, region,
delisted). Sequential fetches, 1s delay, curl subprocess transport
(VM proxy; Blood http cannot egress), batch stops on fetch failure
(403/429 surface as curl -f nonzero).

## Method

- Steam: "AI Generated Content Disclosure" section; excerpt cut at
  System Requirements. Age-gate cookies set (birthtime/mature_content).
- itch.io: "AI Disclosure" info-table row (AI Assisted + categories),
  or Content row "No generative AI was used". Neither row on a real
  game page = not-disclosed (unfilled field).
- Census has no URLs/appids (title/year/platforms/first_counted only),
  so a URL list must be resolved first — sweep search endpoints work
  (Steam search JSON carries appids in capsule URLs; itch search HTML
  carries game URLs), but title-to-URL matching for the full census
  is its own dedupe problem, not solved here.
- Positive controls (`--controls`, verified live Dec 28 2026):
  Code Brown: Protocol (Steam 4738630, disclosed), Alpha Protocol
  (Steam 34010, not-disclosed), adeptus7.itch.io/dominion (disclosed),
  protocol-knight-the-fallen-angel (no-ai-declared). Summary reports
  `blind:true` if any control reads back wrong; a blind batch supports
  no clean claim. Real captured pages in `fixtures/`; parser tests
  mirror that markup.

## Live sample, Dec 28 2026

36 recent-search games (18 Steam + 18 itch) + 4 controls, all fetched,
controls 4/4, unknown 0, ~2.5s/page.
Steam 15/18 disclosed (4 pre-generated, 11 unspecified, 0 live),
3 not-disclosed. itch 6/18 disclosed, 3 no-ai-declared, 9 not-disclosed.
Sample is biased to recent releases (search order), so rates are NOT
census rates: Dec 13 census-wide manual pass was Steam 160/408 (39%),
itch 166/448 (37%). Directionally, the recent Steam cohort discloses
far more often than the census-wide Dec 13 figure; itch recent sample
sits near its Dec 13 rate with a visible no-AI-declared slice.
`sample-urls.tsv` / `sample-results.jsonl` hold the run.

## Full-census run, if commissioned

~1,914 Steam+itch census rows (374 Steam-only + 1,540 itch-only, plus
mixed-platform rows). At 2.5s/page sequential: ~80 minutes, one polite
pass. Schedule as resumable batches (e.g. 200 URLs/run, append JSONL,
skip URLs already in state file, controls at each batch head, stop on
403/429 and resume next window). Weekly full pass or daily rotating
slice both fit the 6h sweep cadence. URL resolution is the real work:
store search per title with normalized-title verification, cached.

## Gaps

- itch class always unspecified (categories only; live/pre-generated
  would need description text, not attempted).
- Keyword classification is conservative: most Steam disclosures read
  unspecified unless they say live/pre-generated plainly.
- Game Jolt / App Store / Google Play / GOG / eShop not covered
  (no standard disclosure field verified for them).
- find_at is a byte scan; fine at this scale, first thing to optimize.
