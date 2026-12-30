# RAIW cover-art pass — itch Protocol census

Covers scored: 1354 files; usable (reason != feature_unavailable): 1266; feature_unavailable: 88 (min side <256px gate). Reasons: {'abstained': 1164, 'classified': 102, 'feature_unavailable': 88}. Scores are evidence, not verdicts.

## By disclosure state
| state | n | median p_synth | mean | detected rate |
|---|---|---|---|---|
| disclosed | 468 | 0.0401 | 0.2099 | 86/468 = 18.4% |
| no-ai-declared | 471 | 0.0148 | 0.0984 | 39/471 = 8.3% |
| not-disclosed | 327 | 0.0157 | 0.0958 | 28/327 = 8.6% |

AUC disclosed-vs-no-ai (p_synth): **0.6776** (n=468 vs 471)

## By year cohort
| cohort | n | median | mean | detected rate |
|---|---|---|---|---|
| <=2021 | 72 | 0.0145 | 0.0546 | 4/72 = 5.6% |
| 2022 | 30 | 0.0113 | 0.078 | 1/30 = 3.3% |
| 2023 | 43 | 0.015 | 0.0552 | 2/43 = 4.7% |
| 2024 | 77 | 0.0173 | 0.0458 | 2/77 = 2.6% |
| 2025 | 298 | 0.0199 | 0.1171 | 28/298 = 9.4% |
| 2026 | 713 | 0.0257 | 0.1752 | 113/713 = 15.8% |
| unknown | 33 | 0.0158 | 0.1199 | 3/33 = 9.1% |

## Cohort x state (median p_synth, n)
| cohort | disclosed | no-ai | not-disclosed |
|---|---|---|---|
| <=2021 | 0.0196 (9) | 0.0165 (14) | 0.0127 (49) |
| 2022 | 0.2929 (2) | 0.019 (8) | 0.0107 (20) |
| 2023 | 0.2945 (4) | 0.0217 (3) | 0.0141 (36) |
| 2024 | 0.0189 (6) | 0.0156 (17) | 0.018 (54) |
| 2025 | 0.0359 (85) | 0.0165 (159) | 0.023 (54) |
| 2026 | 0.042 (355) | 0.0131 (252) | 0.0237 (106) |
| unknown | 0.0864 (7) | 0.0146 (18) | 0.0085 (8) |

## Provider families (classified only)
| label | n | of classified | disclosed/no-ai/not |
|---|---|---|---|
| openai | 58 | 56.9% | 33/13/12 |
| google | 26 | 25.5% | 17/7/2 |
| flux | 6 | 5.9% | 3/1/2 |
| xai | 5 | 4.9% | 3/0/2 |
| ideogram | 3 | 2.9% | 0/1/2 |
| meta | 1 | 1.0% | 0/1/0 |
| bytedance | 1 | 1.0% | 1/0/0 |
| midjourney | 1 | 1.0% | 1/0/0 |
| stable_diffusion | 1 | 1.0% | 1/0/0 |

Classified total: 102/1266 usable (8.1%); abstained: 1164.

## Controls
Pre-2022 covers are the nearest thing to a negative control (pre-generative-AI era, though covers can be replaced after release): see <=2021 cohort above. No dedicated control set was run.
