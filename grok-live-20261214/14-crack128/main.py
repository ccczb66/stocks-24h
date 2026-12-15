"""Primorial-GCD Brent Factorer.

Factors batches of integers below 2^62 into primes.

Strategy, in order for each input value:
  1. One gcd against the primorial of all primes up to 5000 strips every
     small prime factor at once (the gcd itself runs in C).
  2. A tiered deterministic Miller-Rabin test decides primality of what
     remains: small base sets inside their proven ranges, and the known
     seven-base set that is exact below 2^64 above them.
  3. Perfect squares and cubes are split by exact integer roots, so prime
     powers never reach the rho search.
  4. Pollard's rho with Brent's cycle search and batched gcd splits the
     rest.  The polynomial and start are fixed, so repeated runs of the
     same input write identical bytes.

Repeated values in a batch are answered from a cache.
"""

import os
from math import gcd, isqrt, prod

_SMALL_LIMIT = 5000


def _sieve(limit):
    """All primes up to limit, by a bytearray sieve."""
    flags = bytearray(b"\x01") * (limit + 1)
    flags[0] = flags[1] = 0
    for p in range(2, isqrt(limit) + 1):
        if flags[p]:
            step = p
            start = p * p
            flags[start:limit + 1:step] = b"\x00" * ((limit - start) // step + 1)
    return [i for i in range(2, limit + 1) if flags[i]]


_SMALL_PRIMES = _sieve(_SMALL_LIMIT)
_PRIMORIAL = prod(_SMALL_PRIMES)

# Deterministic Miller-Rabin base sets with their proven ranges:
#   n < 4_759_123_141          -> bases 2, 7, 61
#   n < 2_152_302_898_747      -> bases 2, 3, 5, 7, 11
#   n < 2^64                   -> the seven bases below
_BASES_SMALL = (2, 7, 61)
_BASES_MID = (2, 3, 5, 7, 11)
_BASES_BIG = (2, 325, 9375, 28178, 450775, 9780504, 1795265022)


def _is_prime(n):
    """Exact primality for n < 2^62 with no prime factor <= 5000."""
    d = n - 1
    s = (d & -d).bit_length() - 1
    d >>= s
    if n < 4759123141:
        bases = _BASES_SMALL
    elif n < 2152302898747:
        bases = _BASES_MID
    else:
        bases = _BASES_BIG
    for a in bases:
        x = pow(a, d, n)
        if x == 1 or x == n - 1:
            continue
        for _ in range(s - 1):
            x = x * x % n
            if x == n - 1:
                break
        else:
            return False
    return True


def _rho(n):
    """A nontrivial divisor of composite n, by Pollard-Brent rho.

    Deterministic: attempt k uses polynomial x^2 + (1 + k) from y = 2 + k,
    so the same n always splits the same way.
    """
    attempt = 0
    while True:
        c = 1 + attempt
        y = 2 + attempt
        attempt += 1
        g = 1
        r = 1
        q = 1
        x = y
        ys = y
        while g == 1:
            x = y
            for _ in range(r):
                y = (y * y + c) % n
            k = 0
            while k < r and g == 1:
                ys = y
                # A gcd batch of 128 measured fastest on hard semiprimes
                # (16/32/64/128/256 compared); the product q only updates
                # in this compare half of each Brent block, which is why
                # this two-phase form beats a teleporting variant whose
                # q updates on every step.
                batch = 128 if r - k > 128 else r - k
                for _ in range(batch):
                    y = (y * y + c) % n
                    q = q * (x - y) % n
                g = gcd(q, n)
                k += 128
            r <<= 1
        if g == n:
            # Both factors landed in one batch: replay it step by step.
            g = 1
            while g == 1:
                ys = (ys * ys + c) % n
                g = gcd(x - ys, n)
        if g != n:
            return g
        # Degenerate polynomial for this n; try the next one.


def _cube_root(n):
    """Exact integer cube root of n if n is a perfect cube, else 0."""
    r = round(n ** (1.0 / 3.0))
    while (r + 1) ** 3 <= n:
        r += 1
    while r ** 3 > n:
        r -= 1
    return r if r * r * r == n else 0


def _factor_into(n, out):
    """Append the prime factors of n (unsorted) to out."""
    g = gcd(n, _PRIMORIAL)
    if g > 1:
        rest = g
        for p in _SMALL_PRIMES:  # stops at the largest factor of g
            if rest == 1:
                break
            if p * p > rest:
                # rest is prime: it divides the primorial, so all of its
                # prime factors are <= 5000, and none below p divides it.
                while n % rest == 0:
                    out.append(rest)
                    n //= rest
                rest = 1
                break
            if rest % p == 0:
                rest //= p
                while n % p == 0:
                    out.append(p)
                    n //= p
        if rest > 1:
            while n % rest == 0:
                out.append(rest)
                n //= rest
    if n == 1:
        return
    stack = [n]
    while stack:
        m = stack.pop()
        if m == 1:
            continue
        if _is_prime(m):
            out.append(m)
            continue
        # m has no prime factor <= 5000, so a square root of m exceeds
        # 5000 (m > 25_000_000) and a cube root exceeds 5000 too
        # (m > 125_000_000_000); skip the root checks below those bounds.
        if m > 25000000:
            r = isqrt(m)
            if r * r == m:
                stack.append(r)
                stack.append(r)
                continue
            if m > 125000000000:
                r = _cube_root(m)
                if r:
                    stack.append(r)
                    stack.append(r)
                    stack.append(r)
                    continue
        d = _rho(m)
        stack.append(d)
        stack.append(m // d)


def main():
    in_dir = os.environ.get("MAKEFUN_INPUT_DIR") or "/input"
    out_dir = os.environ.get("MAKEFUN_OUTPUT_DIR") or "/output"
    name = os.listdir(in_dir)[0]
    with open(os.path.join(in_dir, name), "rb") as fh:
        nums = list(map(int, fh.read().split()))
    count = nums[0]
    cache = {}
    lines = []
    for value in nums[1:1 + count]:
        line = cache.get(value)
        if line is None:
            factors = []
            _factor_into(value, factors)
            factors.sort()
            line = " ".join(map(str, factors))
            cache[value] = line
        lines.append(line)
    os.makedirs(out_dir, exist_ok=True)
    out_name = name[:-3] + ".out" if name.endswith(".in") else name + ".out"
    with open(os.path.join(out_dir, out_name), "w") as fh:
        fh.write("\n".join(lines))
        fh.write("\n")


if __name__ == "__main__":
    main()
