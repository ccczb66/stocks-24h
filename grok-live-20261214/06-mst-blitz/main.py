import os
from json import loads

# The input format is fixed: plain decimal integers separated by single
# spaces, one edge per line, LF line endings. Turning the separators into
# commas makes the whole file a JSON array of integers, which the C JSON
# scanner parses faster than splitting and converting token by token, and
# Python integers keep weights up to 2**62 (and the total) exact.
_SEPARATORS = bytes.maketrans(b" \n", b",,")


def solve(data):
    nums = loads(b"[" + data.translate(_SEPARATORS)[:-1] + b"]")
    n = nums[0]
    if n <= 1:
        return 0
    if nums[1] < n - 1:
        return -1
    # Pack each edge into one int: weight in the high bits, then the two
    # endpoints (each below 65536). Sorting the packed ints orders the
    # edges by weight, which is all Kruskal's algorithm needs.
    edges = [
        (w << 32) | (u << 16) | v
        for u, v, w in zip(nums[2::3], nums[3::3], nums[4::3])
    ]
    edges.sort()
    # Union-find where parent[root] is the negative component size and
    # parent[child] is the next vertex toward the root. Union by size
    # keeps every tree shallow, so no path compression is needed.
    parent = [-1] * n
    total = 0
    need = n - 1
    for e in edges:
        u = (e >> 16) & 65535
        v = e & 65535
        ru = u
        while parent[ru] >= 0:
            ru = parent[ru]
        rv = v
        while parent[rv] >= 0:
            rv = parent[rv]
        if ru == rv:
            continue
        if parent[ru] > parent[rv]:
            ru, rv = rv, ru
        parent[ru] += parent[rv]
        parent[rv] = ru
        total += e >> 32
        need -= 1
        if need == 0:
            return total
    return -1


def main():
    name = os.listdir("/input")[0]
    with open("/input/" + name, "rb") as f:
        data = f.read()
    ans = solve(data)
    stem = name[:-3] if name.endswith(".in") else name
    with open("/output/" + stem + ".out", "w") as f:
        f.write(str(ans) + "\n")


if __name__ == "__main__":
    main()
