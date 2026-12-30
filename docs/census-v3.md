# Protocol Census V3 — research report

*December 29, 2026. All numbers verified against source files 2026-12-29.
Scores are evidence, never verdicts. No per-game authorship claims.*

## Headline

- **Census: 2,193 games** titled *Protocol* (tracker-data.json, census_date 2026-12-28).
- **Steam disclosure: 151/391 = 38.6%** declare AI use; **2026 cohort 69/121 = 57.0%**.
- **itch disclosure: 559/1,543 = 36.2%** declare AI use; **2026 cohort 421/858 = 49.1%**
  (no-AI-declared 303, silent 134 in 2026).
- **Copy cliff:** Mesmer 9B median p_flag, Steam ≤2021 **0.121** → 2024 **0.976** →
  2026 **0.999**. itch ≤2021 **0.022** → 2024 **0.133** → 2025 **0.942** → 2026 **0.999**.
- **The lady doth protest too much:** itch copy medians by declaration —
  disclosed **0.999**, "no AI" **0.865**, silent **0.144**. Protest reads machine;
  silence reads human. Covers do not protest: no-AI and silent track together.
  Age explains much of it: 159 of the 290 silent games are from before 2025. Within
  2025 (no-AI 0.273, silent 0.996) and 2026 (0.987, 0.997) silent games score higher.
- **Estimates by eye:** adding the games that look machine-made to one person gives
  **51.5%** on Steam (201/390; one game was not given an estimate) and **45.0%** on itch (694/1,543, most never looked at).
  The Mesmer + hand judgement estimate for all of itch is **51–62%** (791 to 951 of 1,543):
  each group of similar Mesmer scores takes the by-eye share of the games looked at in it.
- **2026 only:** the same estimates give **72.7%** on Steam (88/121) and **64–74%** on itch (548 to 634 of 858),
  against 40.1% disclosed for all of Steam from January to early November 2026 (u/ploz via Dexerto).
- **The flood:** 73 dated games from 2010 to 2020, 1,157 in 2026, more than every earlier year together (787).

## Methods

1. **Census.** Title sweep across Steam/itch/App Store; duplicate titles by
   different authors are distinct games. Denominator is resolved-and-checked
   URLs, not census rows (census stores no URLs; title→URL resolution is the work).
2. **Disclosure pass.** Deterministic read of declared fields only: Steam's
   structured AI disclosure section, itch's metadata field. States: disclosed /
   no-ai-declared (itch only) / not-disclosed (silent). Controls 4/4 every chunk;
   unknown 0 on both stores. Steam class keyword-conservative; itch class
   unspecified-only by design.
3. **Text detection.** Mesmer 9B (`mesmertech/mesmer-ai-detector-9b`), p_flag =
   p_ai + p_ai_edited, descriptions ≥50 words (itch n=1,188; Steam n=391).
   First 1,023 tokens, English only.
4. **Cover detection, two instruments.** RAIW (`wiltodelta/raiw-source-classify`,
   CPU ONNX, local; 1,266 usable of 1,354 covers, 88 below size gate) and
   Mesmer image (`mesmertech/mesmer-ai-image-detector`, Colab; 1,354/1,354).

## Controls

- Pre-AI cohorts are the negative control: Steam ≤2021 median 0.121 (n=14),
  itch ≤2021 median 0.022 (n=79), RAIW ≤2021 detected 5.6% (n=72),
  Mesmer image ≤2021 median 0.015 (n=90). Control eras read human on every
  instrument; the flip is in the data, not the detector.
- Mesmer text control bundles: human median 0.041, AI median 0.999.
- Disclosure controls 4/4 live every chunk, both stores.

## Cohort cliff (median p_flag, Mesmer 9B text)

| Cohort | Steam | itch |
|---|---|---|
| ≤2021 | 0.121 (n=14) | 0.022 (n=79) |
| 2022 | 0.050 (n=7) | 0.167 (n=26) |
| 2023 | 0.072 (n=8) | 0.099 (n=41) |
| 2024 | 0.976 (n=9) | 0.133 (n=73) |
| 2025 | 0.9995 (n=44) | 0.942 (n=269) |
| 2026 | 0.9993 (n=121) | 0.999 (n=668) |

Steam flips in 2024, itch in 2025. Early Steam cohorts are small (n=7–14);
137 Steam games have unknown year, 51 are dated 2027+.

## Disclosure vs detection matrix

### Copy (Mesmer 9B, itch, n=1,188)
| Declaration | n | Median | Mean |
|---|---|---|---|
| Disclosed | 452 | 0.999 | 0.896 |
| No AI declared | 446 | 0.865 | 0.566 |
| Silent | 290 | 0.144 | 0.431 |

AUC disclosed-vs-rest **0.736**, disclosed-vs-no-AI **0.713**.
Steam copy does not separate: disclosed 0.9992 vs not-disclosed 0.9966,
AUC **0.616** — on Steam everyone reads machine from 2024 on.

### Covers (itch, n=1,354)
| Declaration | RAIW median / detected | Mesmer image median / ≥0.5 |
|---|---|---|
| Disclosed | 0.040 / 18.4% (n=468) | 0.681 / 51.5% (n=482) |
| No AI declared | 0.015 / 8.3% (n=471) | 0.045 / 21.0% (n=504) |
| Silent | 0.016 / 8.6% (n=327) | 0.043 / 20.7% (n=368) |

AUC disclosed-vs-no-AI: RAIW **0.678**, Mesmer image **0.650**.
RAIW provider calls (102 classified of 1,266): OpenAI 56.9%, Google 25.5%.

**Reading:** declaration separates covers cleanly and copy messily. The
protest effect is a copy phenomenon — plausibly selection (devs declare
no-AI when copy already looks suspicious, or when they're discourse-aware
enough to know the field exists). It is not, by itself, evidence any
individual declaration is false.

## Caveats

- Scores are evidence, never verdicts; no authorship assertion for any game.
- Mesmer image has ~38% false-positive rate on paintings/artwork; covers are
  artwork. Comparative splits only.
- RAIW's 0% FPR benchmark was on photo traps; ≤2021 detected rate 5.6%
  suggests a nonzero artwork FPR floor.
- Descriptions and covers are editable after release; year is release year,
  asset may be newer.
- Denominators differ per lane (391 Steam / 1,543 itch disclosure; 1,188 itch
  text ≥50 words; 1,354 covers; 1,266 RAIW-usable). Game Jolt/App Store/
  Google Play/GOG/eShop rows (~200) have no verified disclosure field, excluded.
- Short copy (<50 words) and non-English copy are unreliable/excluded;
  ESL false positives are a known detector failure mode.
- Humanizers beat open detectors; absence of flag is not proof of human origin.

## Weakest links — manual judging queue

280 borderline games where instruments or declarations disagree, in
`census-v3-judging-queue.csv` (url, scores, blank manual_verdict/notes),
contact sheets (top 12 per category) in `census-v3-sheets/`:

| Category | n | What it tests |
|---|---|---|
| noai_text_high_img_low | 99 | Copy flags, cover clean — protest effect or detector genre bias? |
| noai_text_low_img_high | 4 | Cover flags, copy clean — rarest disagreement |
| silent_flagged_high | 109 | Silent, text or image ≥0.99 — undisclosed, or saturated register? |
| disclosed_reads_human_text | 34 | Declared AI, copy ≤0.1 — disclosure covers assets, not copy? |
| noai_all_high | 34 | No-AI declared, text+image ≥0.99 — hardest convergence |

Estimating by eye: look at cover + description + page, record the estimate
in CSV, then recompute splits excluding likely false positives. The
all-high 34 are the first sheet to judge; if they read human-made, the
instruments share an aesthetic blind spot and every split above weakens.

## Sources

tracker-data.json (census); full-run/steam-results.jsonl, itch-results.jsonl,
itch-descriptions.jsonl (disclosure); results5.json (itch text),
colab-detector3-ran.ipynb outputs (Steam text), results6.json (Mesmer image);
full-run/raiw-results.jsonl + raiw-summary.md (RAIW).
