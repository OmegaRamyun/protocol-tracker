# The Protocol Census

**2,193 distinct video games with "Protocol" in the title** as of December 28, 2026. 1,944 have a known release year, and 83% of those came out in 2025 or 2026. Among this year's Protocol games on Steam, 57.0% declare AI use on their store page.

- **Live page:** https://omegaramyun.github.io/protocol-tracker/
- **Methodology:** https://omegaramyun.github.io/protocol-tracker/methodology.html
- **Research tables:** https://omegaramyun.github.io/protocol-tracker/research.html, with the source files in [`docs/`](docs/)
- **Write-up:** [how the games were counted, from start to finish](https://omegaramyun.github.io/protocol-tracker/how-we-counted.html)
- **Write-up of the first count:** [*Mustache Protocol* and the Games Named "Protocol"](https://omegaramyun.github.io/protocol-tracker/writeup.html) (also as [`writeup.md`](writeup.md))
- **Earlier versions:** [Version 2, the recount](https://omegaramyun.github.io/protocol-tracker/v2/) and [Version 1, the first count](https://omegaramyun.github.io/protocol-tracker/v1/), kept as they were

Google's *Mustache Protocol*, made with Henry Cavill for Movember, is the most visible Protocol game of 2026. The census asks how crowded that shelf already was.

## How the count works

- **The census** is deduplicated across itch.io, Steam, Game Jolt, the App Store and Google Play. It's a floor, not a total: the itch.io recount found games by the word in their address, which about one in ten lacks, and Google Play has no public search.
- **Store sweeps** every six hours search Steam, itch.io and the App Store. New matches show on the page as **possible new games** until someone checks them, and they join the count only after that.
- Every sweep is committed here, so the history is public.

## Data

| File | What it holds |
| :--- | :--- |
| `census.csv` / `census.json` | Every title with its year, platforms and the date it was first counted. `status` marks games that aren't out yet, and `year_from` marks years worked out from the order of itch.io's page list. `checked` marks games confirmed by web search instead of by opening the page |
| `census-v3.json` | The version 3 figures: AI declarations on Steam and itch.io, store page copy, covers and favourites |
| `docs/per-game-rows.csv` / `.json` | What each detector scored 1,934 games, and one person's estimate by eye for 519 of them. The two are kept in separate columns. Neither shows how a game was made, and both can be wrong |
| `docs/` | The rest of the research behind version 3. [`docs/README.md`](docs/README.md) says what each file is |
| `partner-words.csv` | Words paired with "Protocol" in census titles, before 2025 and since. Written by the build |
| `similar-words.csv` | Steam games by release year for Protocol and 33 other title words, counted December 21, 2026 |
| `itch-words.csv` | itch.io pages and accounts using the same words in a page address, counted December 21, 2026 |
| `itch-all-words.csv` | Every word used by at least 100 itch.io accounts in 2019–2024 (3,025 words), ranked by its rise in 2025–2026, counted December 22, 2026 |
| `itch-recount.csv` | All 1,946 itch.io pages with "Protocol" in the address, and why each was or wasn't counted |
| `control-words.csv` | The one-day count of Protocol, Directive and Initiative (December 13) used in the write-up |
| `stats.json` | Figures the census can't give: earlier totals, outside benchmarks and *Mustache Protocol* facts |
| `data.json` | The latest sweep |
| `infographic.jpg` | One-page summary image, free to republish with credit |

## How the site is built

Every number is worked out before the page is published. A small program written in [Blood](https://github.com/anomalyco/blood) reads the data files and the page text in `site/`, and writes finished HTML. Nothing on the page calculates a figure in the browser. The only script is `search.js`, which finds titles.

```
./generator/census-gen
```

That takes well under a second and prints the pages it changed. If the text asks for a figure the data doesn't have, the build stops and names it instead of printing a blank.

**The rebuild is automatic.** `.github/workflows/site.yml` runs the same command whenever data, wording or styles change on `main`, including after each sweep, and commits the new pages.

**A sweep can't change the census.** `data.json` feeds only the section on possible new games. Before each rebuild, `./generator/census-gen --check sweeps` builds the site with five bad sweeps (a store that refused, an old count, an empty result, no store at all, a wrong sighting) and stops if anything outside that section would change.

### Which file to change

| To change | Edit | Then |
| :--- | :--- | :--- |
| Numbers | The data files above | Nothing. The pages follow |
| Wording or order of sections | `site/index.html`, `site/methodology.html`, `site/research.html`, `site/how-we-counted.html`. `site/writeup.html` is the first write-up | Nothing |
| Header, menu, footer | `site/shell.html` | Nothing |
| Look | `styles.css` | Nothing |
| How a figure is worked out or drawn | `generator/*.blood` | Rebuild the program, as below |

Don't edit the HTML in the repository root, because the next build writes over it.

In `site/`, `{{name}}` is a figure the program works out, and `{{v3: path > to > figure | pct}}` is read straight from a file: `v3` is `census-v3.json`, `det` is `docs/detector-aggregates.json`, `judge` is `docs/judging-summary.json` and `stats` is `stats.json`.

Sentences are written by people. If new data changes what a sentence claims, and not only its number, the wording in `site/` needs a look.

### Rebuilding the program

It needs Blood 0.0.26.

```
cd generator
blood test
BLOOD_CPU=generic blood build --release -o census-gen
```

`BLOOD_CPU=generic` matters: without it, the program may not run on GitHub's computers. Commit `census-gen` with the source.

## Making version 4

1. Fill in version 3's `note` in `site/versions.json`. It's the line shown on the strip above the archived page.
2. Run `./generator/census-gen --archive v3`. That saves the current pages, styles, search and data in `v3/`.
3. In `site/versions.json`, add version 4 at the top of the list and set `current` to `v4`. Remove the `v3.html` line from `forwards`, or point it at `v3/`.
4. Change the data and the text in `site/`. The front page becomes version 4, and every page's dropdown picks it up.

Archived pages never change again, apart from their dropdown. (Version 2 had one repair: its ovals are now drawn in groups, because thousands of separate ones froze phones.)

When the calendar reaches 2027, games announced for 2027 count as released once the census date does too. `words_year` and `ai_year` in `stats.json` keep the 2026 comparisons on 2026 until there's new data for them.

The charts are plain HTML. One oval is always one game: filled if its release year is known, empty if it isn't out yet or no year was found. Fonts are self-hosted in `fonts/` (Archivo and Source Serif 4, both under the SIL Open Font License).

Searches can be linked: `?q=neon&store=Steam&year=2026#explorer`.

## Citing

Please credit "The Protocol Census" and link the live page.

>Protocol
