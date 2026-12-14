"""64-Maze Blitz solver.

Reads the batch file in /input, writes answers to /output.
Strategy: whole-grid big-int bitset bidirectional BFS (one Python int holds
every cell, a pad bit per row stops horizontal wrap), except 1-wide corridor
mazes (serpentine / spiral / perfect), where the layer count explodes and a
flat per-cell BFS walk is faster. Corridor detection: fraction of 2x2
all-open blocks among open cells, computed with a few big-int ops.
"""
from os import listdir

TAB = bytes.maketrans(b"#.SE", b"0123")
TAB2 = bytes.maketrans(b"23", b"11")


def corridor(c, joined, ps, pe):
    """Per-cell BFS on the padded alphabet grid ('0' is wall)."""
    w = c + 1
    g = bytearray(b"0" * w + joined + b"0" * w)
    start = w + ps
    target = w + pe
    g[start] = 48
    q = [start]
    append = q.append
    h = 0
    d = 0
    while h < len(q):
        d += 1
        end = len(q)
        while h < end:
            p = q[h]
            h += 1
            n = p - 1
            if n == target:
                return d
            if g[n] != 48:
                g[n] = 48
                append(n)
            n = p + 1
            if n == target:
                return d
            if g[n] != 48:
                g[n] = 48
                append(n)
            n = p - w
            if n == target:
                return d
            if g[n] != 48:
                g[n] = 48
                append(n)
            n = p + w
            if n == target:
                return d
            if g[n] != 48:
                g[n] = 48
                append(n)
    return -1


def solve(r, c, joined):
    w = c + 1
    ps = joined.find(50)
    pe = joined.find(51)
    if abs(ps - pe) in (1, w):
        return 1
    open_bits = int(joined.translate(TAB2), 2)
    open_n = open_bits.bit_count()
    if open_n * 4 < r * c * 3:
        blocks = (open_bits & (open_bits >> 1) & (open_bits >> w)
                  & (open_bits >> (w + 1))).bit_count()
        if blocks * 33 < open_n:
            return corridor(c, joined, ps, pe)
    sr, sc = divmod(ps, w)
    er, ec = divmod(pe, w)
    parity = (sr + sc + er + ec) & 1
    length = len(joined)
    fa = 1 << (length - 1 - ps)
    fb = 1 << (length - 1 - pe)
    ua = open_bits ^ fa
    ub = open_bits ^ fb
    va = fa
    vb = fb
    d = 0
    while True:
        fa = ((fa << 1) | (fa >> 1) | (fa << w) | (fa >> w)) & ua
        if not fa:
            return -1
        d += 1
        ua ^= fa
        va |= fa
        if (d & 1) == parity and fa & vb:
            return d
        fb = ((fb << 1) | (fb >> 1) | (fb << w) | (fb >> w)) & ub
        if not fb:
            return -1
        d += 1
        ub ^= fb
        vb |= fb
        if (d & 1) == parity and fb & va:
            return d


def main():
    name = listdir("/input")[0]
    with open("/input/" + name, "rb") as fh:
        data = fh.read()
    toks = data.translate(TAB).split()
    t = int(toks[0])
    i = 1
    answers = []
    for _ in range(t):
        r = int(toks[i])
        c = int(toks[i + 1])
        i += 2
        rows = toks[i:i + r]
        i += r
        answers.append(str(solve(r, c, b"0".join(rows) + b"0")))
    with open("/output/" + name[:-3] + ".out", "wb") as fh:
        fh.write(("\n".join(answers) + "\n").encode())


main()
