# 64-Maze Blitz solver

Python 3.13, standard library only. `main.py` reads the batch file in
`/input` and writes one answer per maze to `/output`: the minimum number of
4-directional steps from `S` to `E`, or `-1` if unreachable.

Approach: whole-grid big-int bitset bidirectional BFS (one Python int holds
every cell, a pad bit per row stops horizontal wrap), except 1-wide corridor
mazes (serpentine, spiral, perfect), where the BFS layer count explodes and a
flat per-cell BFS walk is faster. Corridor detection uses the fraction of
2x2 all-open blocks among open cells, computed with a few big-int ops.
Intersection checks run only on layers whose parity can match the answer
(grid bipartiteness), and adjacent S/E return immediately.
