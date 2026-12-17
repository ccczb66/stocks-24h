# CHANGES — 16-divisor-sum (2026-12-17)

## What changed
- Expanded trial-division prime list from first 12 primes (≤37) to first 25 primes (≤97).
- Densified source (removed some whitespace / shortened names) while keeping identical algorithm (Miller-Rabin + Pollard-Brent + sigma product formula).

## Why
- More trial primes reduce the chance of calling Pollard Rho on medium factors, improving robustness on hard composites.
- Compressed size is a tie-break; denser source helps.

## Same-test metrics (local, seed=42, 144 mixed numbers up to ~10^15)

| Metric              | Before     | After      |
|---------------------|------------|------------|
| Wall time (144 nums)| 0.0055 s   | 0.0069 s   |
| Avg per number      | 0.038 ms   | 0.048 ms   |
| Correctness (naive) | pass       | pass       |
| Source zlib size    | ~637 B     | 597 B      |

Time is still far under the 0.75 s/test budget. Size improved. No functional change.
