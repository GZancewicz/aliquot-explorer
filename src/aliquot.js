/**
 * Aliquot Sequence Math Engine (BigInt + Miller-Rabin + Pollard's Rho)
 * Pure ES module with zero external dependencies for GitHub Pages.
 */

// Precompute small primes up to 2000 for fast trial division
const SMALL_PRIMES = (() => {
  const limit = 2000;
  const isComposite = new Uint8Array(limit + 1);
  const primes = [];
  for (let i = 2; i <= limit; i++) {
    if (!isComposite[i]) {
      primes.push(BigInt(i));
      for (let j = i * i; j <= limit; j += i) {
        isComposite[j] = 1;
      }
    }
  }
  return primes;
})();

const MR_BASES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];

export function absBigInt(a) {
  return a < 0n ? -a : a;
}

export function gcd(a, b) {
  a = absBigInt(a);
  b = absBigInt(b);
  while (b !== 0n) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}

export function modPow(base, exp, mod) {
  if (mod === 1n) return 0n;
  let result = 1n;
  base = ((base % mod) + mod) % mod;
  while (exp > 0n) {
    if ((exp & 1n) === 1n) {
      result = (result * base) % mod;
    }
    exp >>= 1n;
    if (exp > 0n) {
      base = (base * base) % mod;
    }
  }
  return result;
}

/**
 * Deterministic Miller-Rabin for n < 3.317e24, probabilistic (astronomically accurate) beyond.
 */
export function isPrime(n) {
  if (n < 2n) return false;
  for (const p of SMALL_PRIMES) {
    if (n === p) return true;
    if (n % p === 0n) return false;
    if (p * p > n) return true;
  }

  let d = n - 1n;
  let s = 0;
  while ((d & 1n) === 0n) {
    d >>= 1n;
    s++;
  }

  for (const a of MR_BASES) {
    if (a >= n) break;
    let x = modPow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    let composite = true;
    for (let r = 1; r < s; r++) {
      x = (x * x) % n;
      if (x === n - 1n) {
        composite = false;
        break;
      }
      if (x === 1n) return false;
    }
    if (composite) return false;
  }
  return true;
}

/**
 * Brent's variant of Pollard's rho with batched GCD for fast BigInt splitting.
 */
function pollardRhoBrent(n, deadlineMs = Infinity) {
  if (n % 2n === 0n) return 2n;
  if (n % 3n === 0n) return 3n;

  for (let attempt = 0; attempt < 24; attempt++) {
    if (performance.now() > deadlineMs) {
      throw new Error('FACTOR_TIMEOUT');
    }
    const c = BigInt(1 + attempt * 2);
    let y = BigInt(2 + attempt);
    let m = 64n;
    let g = 1n;
    let r = 1n;
    let q = 1n;
    let x = y;
    let ys = y;

    const f = (v) => (v * v + c) % n;

    while (g === 1n) {
      x = y;
      for (let i = 0n; i < r; i++) {
        y = f(y);
      }
      let k = 0n;
      while (k < r && g === 1n) {
        if (performance.now() > deadlineMs) {
          throw new Error('FACTOR_TIMEOUT');
        }
        ys = y;
        const lim = m < r - k ? m : r - k;
        for (let i = 0n; i < lim; i++) {
          y = f(y);
          const diff = x > y ? x - y : y - x;
          q = (q * diff) % n;
        }
        g = gcd(q, n);
        k += m;
      }
      r <<= 1n;
    }

    if (g === n) {
      do {
        ys = f(ys);
        const diff = x > ys ? x - ys : ys - x;
        g = gcd(diff, n);
      } while (g === 1n);
    }

    if (g !== n && g > 1n) {
      return g;
    }
  }

  throw new Error('FACTOR_FAILED');
}

/**
 * Factorize n >= 1n into sorted [{ prime: BigInt, exp: number }].
 */
export function factorize(n, deadlineMs = Infinity) {
  if (n < 2n) return [];
  const counts = new Map();

  const addFactor = (p, exp = 1) => {
    counts.set(p, (counts.get(p) || 0) + exp);
  };

  let rem = n;
  for (const p of SMALL_PRIMES) {
    if (p * p > rem) break;
    if (rem % p === 0n) {
      let exp = 0;
      while (rem % p === 0n) {
        rem /= p;
        exp++;
      }
      addFactor(p, exp);
    }
  }

  if (rem > 1n) {
    const stack = [rem];
    while (stack.length > 0) {
      const m = stack.pop();
      if (m === 1n) continue;
      if (isPrime(m)) {
        addFactor(m, 1);
      } else {
        const d = pollardRhoBrent(m, deadlineMs);
        stack.push(d);
        stack.push(m / d);
      }
    }
  }

  return Array.from(counts.entries())
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([prime, exp]) => ({ prime, exp }));
}

/**
 * Compute sigma(n) and proper divisor sum s(n) = sigma(n) - n, plus total proper divisor count.
 */
export function analyzeNumber(n, deadlineMs = Infinity) {
  if (n === 0n) {
    return {
      n: 0n,
      factors: [],
      sigma: 0n,
      properSum: 0n,
      properDivisorCount: 0,
      kind: 'zero',
    };
  }
  if (n === 1n) {
    return {
      n: 1n,
      factors: [],
      sigma: 1n,
      properSum: 0n,
      properDivisorCount: 0,
      kind: 'unit',
    };
  }

  const factors = factorize(n, deadlineMs);
  let sigma = 1n;
  let totalDivisors = 1;

  for (const { prime, exp } of factors) {
    let term = 1n;
    let sum = 1n;
    for (let i = 0; i < exp; i++) {
      term *= prime;
      sum += term;
    }
    sigma *= sum;
    totalDivisors *= exp + 1;
  }

  const properSum = sigma - n;
  const properDivisorCount = totalDivisors - 1;

  let kind = 'deficient';
  if (properSum === n) kind = 'perfect';
  else if (properSum > n) kind = 'abundant';
  else if (properSum === 1n) kind = 'prime';

  return {
    n,
    factors,
    sigma,
    properSum,
    properDivisorCount,
    kind,
  };
}

/**
 * Enumerate proper divisors of n given its prime factorization, up to maxCount.
 */
export function getProperDivisors(factors, n, maxCount = 256) {
  if (n <= 1n) return { divisors: [], truncated: false };
  let totalDivisors = 1;
  for (const { exp } of factors) {
    totalDivisors *= exp + 1;
  }
  if (totalDivisors - 1 > maxCount) {
    return { divisors: [], truncated: true, total: totalDivisors - 1 };
  }

  let divs = [1n];
  for (const { prime, exp } of factors) {
    const next = [];
    let pPow = 1n;
    for (let e = 0; e <= exp; e++) {
      for (const d of divs) {
        next.push(d * pPow);
      }
      pPow *= prime;
    }
    divs = next;
  }

  divs.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  // Exclude n itself (last element)
  if (divs.length > 0 && divs[divs.length - 1] === n) {
    divs.pop();
  }
  return { divisors: divs, truncated: false, total: divs.length };
}

/**
 * Convert a BigInt into an approximate JS number (safe for log10 / ratios up to 1e308).
 */
export function bigIntToApproxNumber(n) {
  if (n === 0n) return 0;
  const s = n.toString();
  if (s.length <= 15) return Number(s);
  const mantissa = Number(s.slice(0, 15));
  return mantissa * Math.pow(10, s.length - 15);
}

/**
 * Compute log10(n) accurately for any positive BigInt.
 */
export function log10BigInt(n) {
  if (n <= 0n) return 0;
  const s = n.toString();
  if (s.length <= 15) return Math.log10(Number(s));
  const lead = Number(s.slice(0, 15)) / 1e14;
  return s.length - 1 + Math.log10(lead);
}

export function formatBigInt(n, maxLen = 28) {
  const s = n.toString();
  const formatted = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (s.length <= maxLen) return formatted;
  return `${s.slice(0, 8)}…${s.slice(-6)} (${s.length} digits)`;
}

export function formatFactorization(factors) {
  if (!factors || factors.length === 0) return '—';
  return factors
    .map(({ prime, exp }) => (exp === 1 ? prime.toString() : `${prime}^${exp}`))
    .join(' × ');
}

/**
 * Synchronous computation for tests or small/medium runs.
 */
export function computeAliquotSequence(startInput, options = {}) {
  const start = typeof startInput === 'bigint' ? startInput : BigInt(startInput);
  if (start < 1n) {
    throw new Error('Starting integer must be >= 1');
  }

  const maxSteps = options.maxSteps ?? 300;
  const maxDigits = options.maxDigits ?? 28;
  const stepTimeoutMs = options.stepTimeoutMs ?? 4000;

  const seen = new Map();
  const terms = [];
  let current = start;
  let classification = 'stopped-steps';
  let cycleStart = null;
  let cycleLength = 0;
  let peak = { value: start, index: 0, digits: start.toString().length };

  for (let step = 0; step <= maxSteps; step++) {
    const digits = current.toString().length;
    if (current > peak.value) {
      peak = { value: current, index: step, digits };
    }

    if (seen.has(current)) {
      cycleStart = seen.get(current);
      cycleLength = step - cycleStart;
      if (cycleLength === 1) {
        classification = cycleStart === 0 ? 'perfect' : 'aspiring';
      } else if (cycleLength === 2) {
        classification = 'amicable';
      } else {
        classification = 'sociable';
      }
      break;
    }

    if (current === 0n) {
      terms.push({
        index: step,
        value: 0n,
        digits: 1,
        factors: [],
        sigma: 0n,
        properSum: 0n,
        properDivisorCount: 0,
        kind: 'zero',
        ratio: 0,
      });
      classification = 'terminating';
      break;
    }

    if (digits > maxDigits) {
      terms.push({
        index: step,
        value: current,
        digits,
        factors: null,
        sigma: null,
        properSum: null,
        properDivisorCount: null,
        kind: 'limit-exceeded',
        ratio: null,
      });
      classification = 'stopped-digits';
      break;
    }

    if (step === maxSteps) {
      const deadline = performance.now() + stepTimeoutMs;
      let info;
      try {
        info = analyzeNumber(current, deadline);
      } catch {
        terms.push({
          index: step,
          value: current,
          digits,
          factors: null,
          sigma: null,
          properSum: null,
          properDivisorCount: null,
          kind: 'timeout',
          ratio: null,
        });
        classification = 'stopped-timeout';
        break;
      }
      terms.push({
        index: step,
        value: current,
        digits,
        factors: info.factors,
        sigma: info.sigma,
        properSum: info.properSum,
        properDivisorCount: info.properDivisorCount,
        kind: info.kind,
        ratio: bigIntToApproxNumber(info.properSum) / bigIntToApproxNumber(current),
      });
      classification = 'stopped-steps';
      break;
    }

    const deadline = performance.now() + stepTimeoutMs;
    let info;
    try {
      info = analyzeNumber(current, deadline);
    } catch {
      terms.push({
        index: step,
        value: current,
        digits,
        factors: null,
        sigma: null,
        properSum: null,
        properDivisorCount: null,
        kind: 'timeout',
        ratio: null,
      });
      classification = 'stopped-timeout';
      break;
    }

    seen.set(current, step);
    const ratio = bigIntToApproxNumber(info.properSum) / bigIntToApproxNumber(current);
    terms.push({
      index: step,
      value: current,
      digits,
      factors: info.factors,
      sigma: info.sigma,
      properSum: info.properSum,
      properDivisorCount: info.properDivisorCount,
      kind: info.kind,
      ratio,
    });

    current = info.properSum;
  }

  return buildResultSummary(start, terms, classification, cycleStart, cycleLength, peak);
}

/**
 * Time-sliced async version so the browser UI remains responsive while factoring large terms.
 */
export async function computeAliquotSequenceAsync(startInput, options = {}) {
  const start = typeof startInput === 'bigint' ? startInput : BigInt(startInput);
  if (start < 1n) {
    throw new Error('Starting integer must be >= 1');
  }

  const maxSteps = options.maxSteps ?? 300;
  const maxDigits = options.maxDigits ?? 28;
  const stepTimeoutMs = options.stepTimeoutMs ?? 3500;
  const signal = options.signal;
  const onProgress = options.onProgress;

  const seen = new Map();
  const terms = [];
  let current = start;
  let classification = 'stopped-steps';
  let cycleStart = null;
  let cycleLength = 0;
  let peak = { value: start, index: 0, digits: start.toString().length };
  let lastYield = performance.now();

  const yieldToMain = () => new Promise((resolve) => setTimeout(resolve, 0));

  for (let step = 0; step <= maxSteps; step++) {
    if (signal?.aborted) {
      classification = 'cancelled';
      break;
    }

    const digits = current.toString().length;
    if (current > peak.value) {
      peak = { value: current, index: step, digits };
    }

    if (seen.has(current)) {
      cycleStart = seen.get(current);
      cycleLength = step - cycleStart;
      if (cycleLength === 1) {
        classification = cycleStart === 0 ? 'perfect' : 'aspiring';
      } else if (cycleLength === 2) {
        classification = 'amicable';
      } else {
        classification = 'sociable';
      }
      break;
    }

    if (current === 0n) {
      terms.push({
        index: step,
        value: 0n,
        digits: 1,
        factors: [],
        sigma: 0n,
        properSum: 0n,
        properDivisorCount: 0,
        kind: 'zero',
        ratio: 0,
      });
      classification = 'terminating';
      break;
    }

    if (digits > maxDigits) {
      terms.push({
        index: step,
        value: current,
        digits,
        factors: null,
        sigma: null,
        properSum: null,
        properDivisorCount: null,
        kind: 'limit-exceeded',
        ratio: null,
      });
      classification = 'stopped-digits';
      break;
    }

    const deadline = performance.now() + stepTimeoutMs;
    let info;
    try {
      info = analyzeNumber(current, deadline);
    } catch {
      terms.push({
        index: step,
        value: current,
        digits,
        factors: null,
        sigma: null,
        properSum: null,
        properDivisorCount: null,
        kind: 'timeout',
        ratio: null,
      });
      classification = 'stopped-timeout';
      break;
    }

    seen.set(current, step);
    const ratio = bigIntToApproxNumber(info.properSum) / bigIntToApproxNumber(current);
    terms.push({
      index: step,
      value: current,
      digits,
      factors: info.factors,
      sigma: info.sigma,
      properSum: info.properSum,
      properDivisorCount: info.properDivisorCount,
      kind: info.kind,
      ratio,
    });

    if (step === maxSteps) {
      classification = 'stopped-steps';
      break;
    }

    current = info.properSum;

    if (performance.now() - lastYield > 14) {
      if (onProgress) {
        onProgress({ step, digits, current });
      }
      await yieldToMain();
      lastYield = performance.now();
    }
  }

  return buildResultSummary(start, terms, classification, cycleStart, cycleLength, peak);
}

function buildResultSummary(start, terms, classification, cycleStart, cycleLength, peak) {
  const cycleTerms =
    cycleStart !== null && cycleLength > 0
      ? terms.slice(cycleStart, cycleStart + cycleLength).map((t) => t.value)
      : [];

  let primeBeforeUnit = null;
  if (classification === 'terminating' && terms.length >= 3) {
    const maybePrime = terms[terms.length - 3];
    if (maybePrime.kind === 'prime') {
      primeBeforeUnit = maybePrime.value;
    }
  }

  return {
    start,
    terms,
    classification,
    cycleStart,
    cycleLength,
    cycleTerms,
    peak,
    primeBeforeUnit,
    totalTerms: terms.length,
    finalValue: terms.length > 0 ? terms[terms.length - 1].value : start,
  };
}

export const LANDMARK_PRESETS = [
  {
    n: '6',
    title: 'Perfect (6)',
    tag: 'Period 1',
    category: 'perfect',
    note: 'The smallest perfect number: 1 + 2 + 3 = 6.',
  },
  {
    n: '25',
    title: 'Aspiring (25)',
    tag: 'Eventually Perfect',
    category: 'aspiring',
    note: 'Smallest aspiring number: 25 → 6 → 6…',
  },
  {
    n: '95',
    title: 'Aspiring Chain (95)',
    tag: '2 Steps to 6',
    category: 'aspiring',
    note: '95 → 25 → 6 → 6… converges onto the perfect fixed point.',
  },
  {
    n: '220',
    title: 'Amicable Pair (220)',
    tag: 'Period 2',
    category: 'amicable',
    note: 'Ancient Pythagorean pair: s(220) = 284 and s(284) = 220.',
  },
  {
    n: '1184',
    title: 'Paganini Pair (1184)',
    tag: 'Period 2',
    category: 'amicable',
    note: '1184 ↔ 1210, overlooked by Euler and found in 1866 by 16-year-old Niccolò Paganini.',
  },
  {
    n: '138',
    title: 'The Phoenix (138)',
    tag: '178 Steps',
    category: 'terminating',
    note: 'Soars to 179,931,895,322 at step 117 before collapsing to 1 at step 177 and 0 at step 178.',
  },
  {
    n: '12496',
    title: 'Poulet 5-Cycle (12496)',
    tag: 'Period 5',
    category: 'sociable',
    note: 'Smallest sociable cycle of length > 2, discovered by Paul Poulet in 1918.',
  },
  {
    n: '14316',
    title: 'Poulet 28-Cycle (14316)',
    tag: 'Period 28',
    category: 'sociable',
    note: 'Loops endlessly through 28 distinct integers, peaking at 19,116.',
  },
  {
    n: '1264460',
    title: '4-Cycle (1264460)',
    tag: 'Period 4',
    category: 'sociable',
    note: 'A 4-member sociable cycle discovered by Henri Cohen in 1970.',
  },
  {
    n: '276',
    title: 'Lehmer #1 (276)',
    tag: 'Open Fate',
    category: 'open',
    note: 'Smallest number whose aliquot fate is unknown (Catalan–Dickson conjecture).',
  },
  {
    n: '552',
    title: 'Lehmer #2 (552)',
    tag: 'Open Fate',
    category: 'open',
    note: 'One of the famous "Lehmer Five" below 1,000 whose end remains unknown.',
  },
  {
    n: '840',
    title: 'Open 840',
    tag: 'Open Fate',
    category: 'open',
    note: 'A highly composite starting value whose sequence climbs beyond local bounds.',
  },
];
