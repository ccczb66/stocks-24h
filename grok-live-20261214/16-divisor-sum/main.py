import glob, math
# First 12 primes: trial divisors and Miller-Rabin bases,
# exact below 3.18e23, past the 2^62 input cap.
P = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37]

def prime(n):
  if n < 38:
    return n in P
  d = n - 1
  s = (d & -d).bit_length() - 1
  d >>= s
  for a in P:
    x = pow(a, d, n)
    if 1 < x < n - 1:
      for _ in range(s - 1):
        x = x * x % n
        if x == n - 1:
          break
      else:
        return 0
  return 1

def rho(n):  # Pollard-Brent, next constant on failure
  c = 1
  while 1:
    y, r, q, g = 2, 1, 1, 1
    while g == 1:
      x = y
      for _ in range(r):
        y = (y * y + c) % n
      k = 0
      while k < r and g == 1:
        z = y
        for _ in range(min(128, r - k)):
          y = (y * y + c) % n
          q = q * (x - y) % n
        g = math.gcd(q, n)
        k += 128
      r *= 2
    if g == n:
      g = 1
      while g == 1:
        z = (z * z + c) % n
        g = math.gcd(x - z, n)
    if g < n:
      return g
    c += 1

def sigma(n):
  f = {}
  for p in P:
    while n % p == 0:
      f[p] = f.get(p, 0) + 1
      n //= p
  t = [n] if n > 1 else []
  while t:
    m = t.pop()
    if prime(m):
      f[m] = f.get(m, 0) + 1
    else:
      d = rho(m)
      t += d, m // d
  s = 1
  for p, e in f.items():
    s *= (p ** (e + 1) - 1) // (p - 1)
  return s

f = glob.glob('/input/*')[0]
a = map(int, open(f).read().split())
next(a)
open('/output/' + f[7:-3] + '.out', 'w').write(
  '\n'.join(map(str, map(sigma, a))))
