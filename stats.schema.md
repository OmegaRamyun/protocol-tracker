# `stats.json` Schema & Runtime Derivation Contract

`index.html` is rendered at runtime by `app.js` from five published files in the repository root. Updating the data files updates the page with zero HTML edits.

## Data Ownership Split

| File | Owned by | What `app.js` derives or renders |
| :--- | :--- | :--- |
| `census.json` | Census refresh script | Total count (`games.length`), verified census date (`generated`), dated released count (`year <= censusYear`), undated count (`year == null`), by-year release counts (desktop SVG column chart, mobile horizontal year bars, and companion data table), surge-window (`surge_start_year..censusYear`) count and share (%), platform presences (split on `;`), and exact-title `Shadow Protocol` count. |
| `partner-words.csv` | Census refresh script | Top 8 partner words by `in_2025_2026` descending, bar widths, `New` markers where `before_2025 === 0`, and the zero-before-2025 legend list. |
| `control-words.csv` | Control-word audit script | Summary-strip comparison (`402 vs. 28 vs. 25`), Steam control-words bar chart (`word`, `steam_titles_containing_word`), scale ceiling, and summary/context text. |
| `data.json` | 6-hour sweep cron | `last_swept` timestamp, relative elapsed time, `stores_checked`, and `sightings` list (`title`, `platform`, `first_seen`, optional `url`). |
| `stats.json` | Census refresh / editorial cron | Curated non-derivable figures only: baseline snapshot, surge start year, AI-disclosure audit results, storefront template-word growth context, platform coverage note, and *Mustache Protocol* facts. |

## `stats.json` Schema (v1)

All date fields use ISO 8601 calendar dates (`YYYY-MM-DD`). `app.js` parses them as location-agnostic calendar dates (`Temporal.PlainDate` when available, UTC calendar fallback otherwise) so dates never shift across time zones.

```json
{
  "schema_version": 1,
  "census_date": "2026-12-13",
  "baseline": {
    "count": 990,
    "date": "2026-11-15"
  },
  "surge_start_year": 2025,
  "ai_disclosure": {
    "steam_2026": {
      "year": 2026,
      "disclosed": 63,
      "total": 116,
      "percent": 54.3,
      "benchmark_multiplier_min": 1.35,
      "benchmark_multiplier_max": 1.76
    },
    "steam_all": {
      "disclosed": 159,
      "total": 407,
      "percent": 39.1
    },
    "itch_all": {
      "disclosed": 166,
      "total": 448,
      "percent": 37.1
    }
  },
  "template_words": {
    "source": "GIES, September 29, 2026",
    "scope": "Steam titles by year",
    "start_year": 2021,
    "end_year": 2025,
    "words": [
      { "word": "Survivors", "start": 3, "end": 90 },
      { "word": "Backrooms", "start": 1, "end": 66 },
      { "word": "Idle", "start": 20, "end": 96 },
      { "word": "Cozy", "start": 3, "end": 41 }
    ]
  },
  "platforms_note": "Google Play was not re-checked in December.",
  "mustache_protocol": {
    "title": "Mustache Protocol",
    "star": "Henry Cavill",
    "built_with": "Gemini in Antigravity on a Googlebook",
    "cause": "Movember",
    "live_date": "2026-11-11",
    "donation_per_play_usd": 11,
    "campaign_start": "2026-11-11",
    "campaign_end": "2026-11-30",
    "donation_cap_usd": 500000,
    "hook_line": "You're the star of a phenomenon nobody saw coming."
  }
}
```

### Field Reference

- `schema_version` (`integer`, required): Currently `1`.
- `census_date` (`string`, `YYYY-MM-DD`, required): Curated verified census date. Used as fallback if `census.json` omits `generated`, and for baseline-to-census day-span calculation alongside `census.json.generated`.
- `baseline.count` (`integer`, required): Previous verified census total used to compute `+delta` against `census.json.games.length`.
- `baseline.date` (`string`, `YYYY-MM-DD`, required): Date of the previous verified census. Elapsed days (`census_date - baseline.date`) and approximate daily rate (`Math.round(delta / days)`) are derived at runtime.
- `surge_start_year` (`integer`, required): First year of the highlighted surge window (inclusive through `censusYear`).
- `ai_disclosure.steam_2026` (`object`, required):
  - `year` (`integer`): Audit cohort year.
  - `disclosed` (`integer`): Titles disclosing AI use.
  - `total` (`integer`): Titles audited in the cohort.
  - `percent` (`number`, optional): Display percentage to one decimal place. If omitted, `app.js` computes `(disclosed / total) * 100`.
  - `benchmark_multiplier_min` / `benchmark_multiplier_max` (`number`): Wider Steam benchmark multiplier range.
- `ai_disclosure.steam_all` / `ai_disclosure.itch_all` (`object`, required): Same `{ disclosed, total, percent? }` shape.
- `template_words` (`object`, optional): Curated storefront template-word growth context rendered as a subordinate table beneath the Steam control-word bars:
  - `source` (`string`): Attribution string (e.g. `GIES, September 29, 2026`).
  - `scope` (`string`): Series scope (e.g. `Steam titles by year`).
  - `start_year` / `end_year` (`integer`): Comparison years for the table columns.
  - `words` (`array` of `{ word, start, end }`): Curated title counts in `start_year` and `end_year`.
- `platforms_note` (`string`, optional): Coverage caveat appended to the Storefronts note.
- `mustache_protocol` (`object`, required): Structured facts for the featured section (`title`, `star`, `built_with`, `cause`, `live_date`, `donation_per_play_usd`, `campaign_start`, `campaign_end`, `donation_cap_usd`, `hook_line`).

## Fallback Behaviour

`index.html` ships a complete static fallback snapshot in its markup so the page remains readable without JavaScript or if a fetch fails. Each source (`census.json`, `partner-words.csv`, `control-words.csv`, `stats.json`, `data.json`) is fetched independently with a 10-second timeout. If any file fails to load or fails basic shape validation:

1. The fallback markup for that file's sections stays intact (no blank sections, no `NaN`).
2. A visible `role="status"` notice banner at the top of `<main>` names the file(s) that could not be loaded.
3. If `data.json` fails, the live sweep list also reports `Sweep data unavailable.`
