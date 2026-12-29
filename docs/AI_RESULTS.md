# CPU benchmark · World Tour

Each cell shows mean strokes (including penalties and capped holes) / percentage holed without a cap. A ball sunk on stroke eight is holed. All players had identical conditions for matching stroke numbers. A lower mean is better.

| Course | Rookie | Casual | Club | Pro | Expert | Master |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| West Coast Welcome | 2.10 / 100.0% | 1.87 / 100.0% | 1.67 / 100.0% | 1.37 / 100.0% | 1.00 / 100.0% | 1.00 / 100.0% |
| The Bank Shot | 2.47 / 100.0% | 2.10 / 100.0% | 1.83 / 100.0% | 1.70 / 100.0% | 1.37 / 100.0% | 1.07 / 100.0% |
| Black Sand | 4.30 / 86.7% | 3.03 / 96.7% | 1.87 / 100.0% | 1.60 / 100.0% | 1.53 / 100.0% | 1.13 / 100.0% |
| Mill Timing | 2.23 / 100.0% | 2.13 / 100.0% | 1.83 / 100.0% | 1.40 / 100.0% | 1.37 / 100.0% | 1.03 / 100.0% |
| Atlantic Curve | 2.77 / 100.0% | 2.00 / 100.0% | 2.03 / 100.0% | 1.90 / 100.0% | 1.77 / 100.0% | 1.50 / 100.0% |
| Echo Canyon | 3.53 / 100.0% | 2.37 / 100.0% | 2.33 / 100.0% | 2.03 / 100.0% | 1.80 / 100.0% | 1.43 / 100.0% |
| Bamboo Split | 3.67 / 100.0% | 2.70 / 100.0% | 2.30 / 100.0% | 2.03 / 100.0% | 1.87 / 100.0% | 1.53 / 100.0% |
| Skyline Drop | 3.90 / 96.7% | 2.20 / 100.0% | 2.00 / 100.0% | 1.83 / 100.0% | 1.63 / 100.0% | 1.33 / 100.0% |
| Last Light | 3.50 / 100.0% | 2.23 / 100.0% | 2.10 / 100.0% | 1.67 / 100.0% | 1.30 / 100.0% | 1.07 / 100.0% |
| **All 270 holes per level** | 3.16 / 98.1% | 2.29 / 99.6% | 2.00 / 100.0% | 1.73 / 100.0% | 1.51 / 100.0% | 1.23 / 100.0% |

Run `npm run benchmark` to reproduce the experiment. The ordinary importer loads each original. Match seeds are 1729 + 104729 × trial for trials 0–29. This gives 1,620 independent player-hole runs. Player index 0, hole index 0, minimum release tick 139, no stored solutions. The comparison uses the full per-level simulation budgets to avoid dependence on CPU scheduling. During play the worker also has a wall-clock deadline.

[Raw per-trial results](ai-trials.csv) include the initial seed, water penalties, technical resets and simulations used. A local copy with planner timings is written to `.artifacts/ai-results.json`.
