# `stats.json` Schema & Runtime Derivation Contract

`index.html` is rendered at runtime by `app.js` from five published files in the repository root. Updating the data files updates the page with zero HTML edits.

## Data Ownership Split

| File | Owned by | What `app.js` derives or renders |
| :--- | :--- | :--- |
| `census.json` | Census refresh script | Total, verified census date (`generated`), the stacks of ovals by release year (`year <= censusYear`, then games not out yet, then games with no year found; a game is not out yet if its `year` is later or its `status` is `unreleased`; `year_from` marks a year worked out from the order of itch.io's page list instead of a store's release date, and the page doesn't read it), counts from `surge_start_year` on, store counts (split on `;`), games added in the recount (`first_counted` equal to `recount.date`), the most repeated title and other titles used by eight or more games, and the searchable title list. `checked` marks games confirmed by web search instead of by opening the page, and the page doesn't read it. |
| `partner-words.csv` | Census refresh script | Top 10 partner words by `in_2025_2026` descending, as ovals before 2025 and since, and the list of words with `before_2025 === 0` and at least ten titles since. |
| `similar-words.csv` | One-time count, December 21, 2026 | Steam games by release year for each `word`, with its `group` (`protocol`, `official`, `thriller`, `genre`). The race chart compares `protocol` with `any official`, where a title with two official words counts once. The fads table lists `genre` words beside `protocol`. |
| `itch-words.csv` | One-time count, December 21, 2026 | itch.io pages and accounts with each `word` in a page address, and the rate per 10,000 accounts that made a page. The page doesn't read it. |
| `itch-all-words.csv` | One-time count, December 22, 2026 | The same rate for every word used by at least 100 accounts in 2019–2024, ranked by `times`. The page doesn't read it: the itch.io table is static. |
| `itch-recount.csv` | One-time count, December 22, 2026 | Every itch.io page with "Protocol" in its address, with its `outcome` and `why`. The page doesn't read it. |
| `data.json` | 6-hour sweep cron | `last_swept`, `stores_checked`, and `sightings` (`title`, `platform`, `first_seen`, optional `url`). |
| `stats.json` | Census refresh / editorial cron | Curated figures that can't be derived: baseline, surge start year, AI-disclosure audit and its Steam-wide benchmarks, template-word counts (write-up only), store coverage note, and *Mustache Protocol* facts. |

## `stats.json` Schema (v1)

All date fields use ISO 8601 calendar dates (`YYYY-MM-DD`). `app.js` reads and prints them in UTC so dates never shift across time zones.

```json
{
  "schema_version": 1,
  "census_date": "2026-12-22",
  "baseline": {
    "count": 990,
    "date": "2026-11-15"
  },
  "recount": {
    "date": "2026-12-22",
    "found": 1118,
    "previous_total": 1079,
    "previous_date": "2026-12-21"
  },
  "surge_start_year": 2025,
  "ai_disclosure": {
    "steam_2026": {
      "year": 2026,
      "disclosed": 68,
      "total": 121,
      "percent": 56.2,
      "benchmark_multiplier_min": 1.4,
      "benchmark_multiplier_max": 1.82
    },
    "benchmarks": [
      {
        "kind": "latest_month",
        "period": "October 2026",
        "percent": 49.9,
        "source": "u/ploz count, via Dexerto",
        "url": "https://www.dexerto.com/gaming/almost-half-of-all-new-steam-games-use-ai-now-3423933/"
      },
      {
        "kind": "year_to_date",
        "period": "January to early November 2026",
        "percent": 40.1,
        "source": "u/ploz count, via Dexerto",
        "url": "https://www.dexerto.com/gaming/almost-half-of-all-new-steam-games-use-ai-now-3423933/"
      },
      {
        "kind": "earlier",
        "period": "January to July 2026",
        "percent": 30.8,
        "source": "Haro census",
        "url": "https://fragwyz.substack.com/p/three-years-of-ai-on-steam"
      }
    ],
    "steam_all": {
      "disclosed": 160,
      "total": 408,
      "percent": 39.2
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
      {
        "word": "Survivors",
        "start": 3,
        "end": 90
      },
      {
        "word": "Backrooms",
        "start": 1,
        "end": 66
      },
      {
        "word": "Idle",
        "start": 20,
        "end": 96
      },
      {
        "word": "Cozy",
        "start": 3,
        "end": 41
      }
    ]
  },
  "platforms_note": "Google Play has no public search API, so its figure is from the November count. A manual search on December 13 found more titles there that are still waiting to be verified.",
  "mustache_protocol": {
    "title": "Mustache Protocol",
    "star": "Henry Cavill",
    "built_with": "Antigravity and other AI tools on a Googlebook",
    "cause": "Movember",
    "live_date": "2026-11-11",
    "donation_per_play_usd": 11,
    "campaign_start": "2026-11-11",
    "campaign_end": "2026-11-30",
    "donation_cap_usd": 500000,
    "hook_line": "The star of a phenomenon nobody saw coming."
  }
}
```

### Field Reference

- `schema_version` (`integer`, required): Currently `1`.
- `census_date` (`string`, `YYYY-MM-DD`, required): Curated verified census date. Used as fallback if `census.json` omits `generated`, and for baseline-to-census day-span calculation alongside `census.json.generated`.
- `baseline.count` (`integer`, required): Previous verified census total used to compute `+delta` against `census.json.games.length`.
- `baseline.date` (`string`, `YYYY-MM-DD`, required): Date of the previous verified census. Elapsed days (`census_date - baseline.date`) and approximate daily rate (`Math.round(delta / days)`) are derived at runtime.
- `recount` (`object`, optional): The latest full recount: its `date`, how many games it `found`, and the total (`previous_total`) and date (`previous_date`) before it. While `date` matches the census date, the note under the chart describes the recount instead of a daily rate. The search checkbox lists the games it added.
- `surge_start_year` (`integer`, required): First year of the highlighted surge window (inclusive through `censusYear`).
- `ai_disclosure.steam_2026` (`object`, required):
  - `year` (`integer`): Audit cohort year.
  - `disclosed` (`integer`): Titles disclosing AI use.
  - `total` (`integer`): Titles audited in the cohort.
  - `percent` (`number`, optional): Display percentage to one decimal place. If omitted, `app.js` computes `(disclosed / total) * 100`.
  - `benchmark_multiplier_min` / `benchmark_multiplier_max` (`number`): `percent` divided by the highest and lowest year-to-date benchmark. Only shown if `benchmarks` is missing. Recompute both whenever `percent` changes.
- `ai_disclosure.benchmarks` (`array`, optional): Disclosure rates for all of Steam, listed in the chart in this order. Each has `kind`, `period`, `percent`, `source` and `url`. The text compares Protocol games with the `year_to_date` and `latest_month` entries, and says so when the gap to the latest month is within chance (one-sample z test, 95%).
- `ai_disclosure.steam_all` / `ai_disclosure.itch_all` (`object`, required): Same `{ disclosed, total, percent? }` shape.
- `template_words` (`object`, optional): Published counts for other title words that surged on Steam. Used for a figure in the write-up; the page itself reads `similar-words.csv`:
  - `source` (`string`): Attribution string (e.g. `GIES, September 29, 2026`).
  - `scope` (`string`): Series scope (e.g. `Steam titles by year`).
  - `start_year` / `end_year` (`integer`): Comparison years for the table columns.
  - `words` (`array` of `{ word, start, end }`): Curated title counts in `start_year` and `end_year`.
- `platforms_note` (`string`, optional): Coverage caveat shown beside the store counts.
- `mustache_protocol` (`object`, required): Structured facts for the featured section (`title`, `star`, `built_with`, `cause`, `live_date`, `donation_per_play_usd`, `campaign_start`, `campaign_end`, `donation_cap_usd`, `hook_line`). `built_with` completes the sentence "Google built it with …". `campaign_start` and `hook_line` are kept for reference but not shown.

## Fallback Behaviour

`index.html` ships a complete static fallback snapshot in its markup so the page remains readable without JavaScript or if a fetch fails. Each source (`census.json`, `partner-words.csv`, `similar-words.csv`, `stats.json`, `data.json`) is fetched independently with a 10-second timeout. If any file fails to load or fails basic shape validation:

1. The fallback markup for that file's sections stays intact (no blank sections, no `NaN`).
2. A visible notice at the top of `<main>` names the file(s) that could not be loaded.
