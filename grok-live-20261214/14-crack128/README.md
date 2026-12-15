# Primorial-GCD Brent Factorer

Factors batches of up to 128 integers below 2^62 into primes, in pure
Python 3.13 (standard library only), least CPU time wins.

## How it works

For each input value, in order:

1. **Primorial-GCD strip** — one `math.gcd` against the product of all
   primes up to 5000 removes every small prime factor at once; the gcd
   runs in C, replacing hundreds of Python-level trial divisions.
2. **Tiered deterministic Miller-Rabin** — bases 2, 7, 61 below
   4,759,123,141; bases 2, 3, 5, 7, 11 below 2,152,302,898,747; and the
   known seven-base set that is exact below 2^64 above that. Strong
   pseudoprimes and Carmichael numbers are judged composite correctly.
3. **Perfect-power split** — exact integer square/cube roots split prime
   powers before any search.
4. **Pollard-Brent rho** — Brent's cycle search with the gcd batched
   every 128 steps (measured fastest against 16/32/64/256 on hard
   semiprimes), fixed polynomial and start per attempt so repeated runs
   write identical bytes.

Repeated values in a batch are answered from a cache.

## I/O

Reads the sole file in `$MAKEFUN_INPUT_DIR` (default `/input`): line 1 is
N, then N integers. Writes N lines to the matching `.out` file in
`$MAKEFUN_OUTPUT_DIR` (default `/output`), each line listing the prime
factors in non-decreasing order, space-separated.

## Verification

All four public examples reproduce byte-identically; adversarial cases
(strong pseudoprimes 2047, 3215031751, 3825123056546413051; Carmichael
numbers 561, 1105, 1729; 2^62-1; the largest prime below 2^62; prime
squares and cubes; brute-force check of 2..299) all factor correctly.
