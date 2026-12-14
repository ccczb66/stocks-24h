from bisect import*
from glob import*
p, = glob('/input/*')
o = open(p.replace('in', 'out'), 'w')
for s in [*open(p)][2::2]:
    t = []
    for x in map(int, s.split()): t[bisect_left(t, x):bisect_left(t, x) + 1] = x,
    print(len(t), file=o)