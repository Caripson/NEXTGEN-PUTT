# CPU benchmark · Expedition

Each cell shows mean strokes (including penalties and capped holes) / percentage holed without a cap. A ball sunk on stroke eight is holed. All players had identical conditions for matching stroke numbers. A lower mean is better.

| Course | Rookie | Casual | Club | Pro | Expert | Master |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Sun Vault | 6.70 / 80.0% | 4.60 / 100.0% | 4.53 / 100.0% | 3.40 / 100.0% | 3.27 / 100.0% | 2.73 / 100.0% |
| Jade Hollow | 7.13 / 53.3% | 4.70 / 100.0% | 4.03 / 100.0% | 3.67 / 100.0% | 3.30 / 100.0% | 3.13 / 100.0% |
| Crown Keep | 7.90 / 10.0% | 7.63 / 33.3% | 6.73 / 80.0% | 4.83 / 100.0% | 4.13 / 100.0% | 4.03 / 100.0% |
| Aurora Pass | 7.97 / 3.3% | 5.80 / 90.0% | 5.20 / 100.0% | 4.67 / 100.0% | 4.47 / 100.0% | 3.83 / 100.0% |
| Neon Cascade | 7.73 / 40.0% | 6.50 / 70.0% | 4.63 / 100.0% | 3.73 / 100.0% | 3.30 / 100.0% | 3.00 / 100.0% |
| **All 150 holes per level** | 7.49 / 37.3% | 5.85 / 78.7% | 5.03 / 96.0% | 4.06 / 100.0% | 3.69 / 100.0% | 3.35 / 100.0% |

Run `npm run benchmark -- --expedition` to reproduce the experiment. The ordinary importer loads each original. Match seeds are 1729 + 104729 × trial for trials 0–29. This gives 900 independent player-hole runs. Player index 0, hole index 0, minimum release tick 139, no stored solutions. The comparison uses the full per-level simulation budgets to avoid dependence on CPU scheduling. During play the worker also has a wall-clock deadline.

[Raw per-trial results](expedition-trials.csv) include the initial seed, water penalties, technical resets and simulations used. A local copy with planner timings is written to `.artifacts/expedition-results.json`.
