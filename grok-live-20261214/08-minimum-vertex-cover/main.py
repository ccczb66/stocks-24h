import glob


def cover_sparse(adj, mask, memo):
    """Exact minimum vertex cover of the subgraph induced by mask.

    Branch-and-reduce: isolated vertices drop out, a leaf forces its
    neighbour into the cover, otherwise branch on a maximum-degree
    vertex (take it, or take all of its neighbours).  Results for
    induced subgraphs are memoised by vertex mask.
    """
    add = 0
    while True:
        if not mask:
            return add
        hit = memo.get(mask)
        if hit is not None:
            return add + hit
        leaf = -1
        isolated = 0
        branch_v = -1
        branch_d = -1
        rest = mask
        while rest:
            lsb = rest & -rest
            v = lsb.bit_length() - 1
            rest ^= lsb
            d = (adj[v] & mask).bit_count()
            if d == 0:
                isolated |= lsb
            elif d == 1:
                leaf = v
            if d > branch_d:
                branch_d = d
                branch_v = v
        if isolated:
            mask &= ~isolated
            continue
        if leaf >= 0:
            add += 1
            mask &= ~adj[leaf]
            mask &= ~(1 << leaf)
            continue
        break
    v = branch_v
    take_v = 1 + cover_sparse(adj, mask & ~(1 << v), memo)
    take_neighbours = branch_d + cover_sparse(
        adj, mask & ~(1 << v) & ~adj[v], memo)
    result = take_v if take_v < take_neighbours else take_neighbours
    memo[mask] = result
    return add + result


def cover_dense(adj, verts, comp):
    """Exact minimum vertex cover of a dense component.

    cover = |V| - alpha, and alpha is the size of a maximum clique in
    the complement graph.  Bitmask branch-and-bound with greedy
    colouring bounds (Tomita-style MCQ); a few greedy independent-set
    orders seed the incumbent so the colour bound prunes early.
    """
    size = len(verts)
    comp_adj = [0] * (max(verts) + 1)
    for v in verts:
        comp_adj[v] = comp & ~adj[v] & ~(1 << v)
    by_degree = sorted(verts, key=lambda v: (adj[v] & comp).bit_count())
    best = [0]
    for shift in range(3):
        cand = comp
        count = 0
        for v in by_degree[shift:] + by_degree[:shift]:
            if cand >> v & 1:
                count += 1
                cand &= ~(1 << v)
                cand &= ~adj[v]
        if count > best[0]:
            best[0] = count

    def expand(cand, depth):
        order = []
        colours = []
        rest = cand
        colour = 0
        while rest:
            colour += 1
            avail = rest
            while avail:
                v = avail.bit_length() - 1
                lsb = 1 << v
                order.append(v)
                colours.append(colour)
                rest ^= lsb
                avail ^= lsb
                avail &= ~comp_adj[v]
        for idx in range(len(order) - 1, -1, -1):
            if depth + colours[idx] <= best[0]:
                return
            v = order[idx]
            narrowed = cand & comp_adj[v]
            if narrowed:
                expand(narrowed, depth + 1)
            elif depth + 1 > best[0]:
                best[0] = depth + 1
            cand &= ~(1 << v)

    expand(comp, 0)
    return size - best[0]


def solve_one(n, adj):
    total = 0
    remaining = (1 << n) - 1
    memo = {}
    while remaining:
        seed = remaining & -remaining
        comp = seed
        frontier = seed
        while frontier:
            reached = 0
            rest = frontier
            while rest:
                lsb = rest & -rest
                reached |= adj[lsb.bit_length() - 1]
                rest ^= lsb
            frontier = reached & remaining & ~comp
            comp |= frontier
        remaining &= ~comp
        verts = []
        rest = comp
        edge_ends = 0
        min_degree = 99
        while rest:
            lsb = rest & -rest
            v = lsb.bit_length() - 1
            rest ^= lsb
            verts.append(v)
            degree = (adj[v] & comp).bit_count()
            edge_ends += degree
            if degree < min_degree:
                min_degree = degree
        if edge_ends == 0:
            continue
        # Branch-and-reduce wins on very sparse components and on
        # irregular sparse ones, where leaf reductions fire.  On
        # regular or denser components (no reductions to exploit)
        # the complement clique bound wins by a wide margin.
        if 2 * edge_ends <= 5 * len(verts) or (
                2 * edge_ends <= 9 * len(verts) and min_degree <= 2):
            total += cover_sparse(adj, comp, memo)
        else:
            total += cover_dense(adj, verts, comp)
    return total


def main():
    path, = glob.glob('/input/*')
    with open(path, 'rb') as handle:
        numbers = iter(map(int, handle.read().split()))
    bits = [1 << v for v in range(40)]
    answers = []
    for _ in range(next(numbers)):
        n = next(numbers)
        m = next(numbers)
        adj = [0] * n
        for _ in range(m):
            u = next(numbers)
            v = next(numbers)
            adj[u] |= bits[v]
            adj[v] |= bits[u]
        answers.append(str(solve_one(n, adj)))
    out_path = '/output/' + path.rsplit('/', 1)[1][:-3] + '.out'
    with open(out_path, 'w') as handle:
        handle.write('\n'.join(answers) + '\n')


main()
