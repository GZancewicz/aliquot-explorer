import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isPrime,
  factorize,
  analyzeNumber,
  getProperDivisors,
  computeAliquotSequence,
  computeAliquotSequenceAsync,
} from '../src/aliquot.js';

test('isPrime handles small numbers, Carmichael numbers, and large primes', () => {
  assert.equal(isPrime(0n), false);
  assert.equal(isPrime(1n), false);
  assert.equal(isPrime(2n), true);
  assert.equal(isPrime(3n), true);
  assert.equal(isPrime(4n), false);
  assert.equal(isPrime(561n), false); // Carmichael
  assert.equal(isPrime(1105n), false);
  assert.equal(isPrime(1729n), false);
  assert.equal(isPrime(2305843009213693951n), true); // Mersenne prime M61
  assert.equal(isPrime(2305843009213693953n), false);
});

test('factorize returns exact sorted prime powers', () => {
  assert.deepEqual(factorize(1n), []);
  assert.deepEqual(factorize(60n), [
    { prime: 2n, exp: 2 },
    { prime: 3n, exp: 1 },
    { prime: 5n, exp: 1 },
  ]);
  const bigSemiprime = 1000000007n * 1000000009n;
  assert.deepEqual(factorize(bigSemiprime), [
    { prime: 1000000007n, exp: 1 },
    { prime: 1000000009n, exp: 1 },
  ]);
});

test('analyzeNumber and getProperDivisors match classic values', () => {
  const info6 = analyzeNumber(6n);
  assert.equal(info6.properSum, 6n);
  assert.equal(info6.kind, 'perfect');
  assert.deepEqual(getProperDivisors(info6.factors, 6n).divisors, [1n, 2n, 3n]);

  const info220 = analyzeNumber(220n);
  assert.equal(info220.properSum, 284n);
  assert.equal(info220.kind, 'abundant');
  assert.equal(info220.properDivisorCount, 11);

  const info284 = analyzeNumber(284n);
  assert.equal(info284.properSum, 220n);
  assert.equal(info284.kind, 'deficient');
});

test('computeAliquotSequence classifies terminating, perfect, aspiring, amicable, and sociable', () => {
  const res1 = computeAliquotSequence(1n);
  assert.equal(res1.classification, 'terminating');
  assert.deepEqual(res1.terms.map((t) => t.value), [1n, 0n]);

  const res7 = computeAliquotSequence(7n);
  assert.equal(res7.classification, 'terminating');
  assert.equal(res7.primeBeforeUnit, 7n);
  assert.deepEqual(res7.terms.map((t) => t.value), [7n, 1n, 0n]);

  const res6 = computeAliquotSequence(6n);
  assert.equal(res6.classification, 'perfect');
  assert.equal(res6.cycleStart, 0);
  assert.equal(res6.cycleLength, 1);

  const res95 = computeAliquotSequence(95n);
  assert.equal(res95.classification, 'aspiring');
  assert.equal(res95.cycleStart, 2);
  assert.equal(res95.cycleLength, 1);
  assert.deepEqual(res95.cycleTerms, [6n]);

  const res220 = computeAliquotSequence(220n);
  assert.equal(res220.classification, 'amicable');
  assert.equal(res220.cycleStart, 0);
  assert.equal(res220.cycleLength, 2);
  assert.deepEqual(res220.cycleTerms, [220n, 284n]);

  const res12496 = computeAliquotSequence(12496n);
  assert.equal(res12496.classification, 'sociable');
  assert.equal(res12496.cycleLength, 5);

  const res14316 = computeAliquotSequence(14316n);
  assert.equal(res14316.classification, 'sociable');
  assert.equal(res14316.cycleLength, 28);
});

test('computeAliquotSequence solves 138 all the way to termination at step 178', () => {
  const res138 = computeAliquotSequence(138n, { maxSteps: 250, maxDigits: 20 });
  assert.equal(res138.classification, 'terminating');
  assert.equal(res138.totalTerms, 179); // steps 0..178, reaching 1 at 177 and 0 at 178
  assert.equal(res138.primeBeforeUnit, 59n);
  assert.equal(res138.peak.index, 117);
  assert.equal(res138.peak.value, 179931895322n);
  assert.equal(res138.finalValue, 0n);
});

test('computeAliquotSequence handles 276 cleanly up to 24 digits', () => {
  const t0 = performance.now();
  const res276 = computeAliquotSequence(276n, { maxSteps: 300, maxDigits: 24 });
  const elapsed = performance.now() - t0;
  assert.equal(res276.classification, 'stopped-digits');
  assert.ok(res276.terms.length > 50);
  assert.ok(elapsed < 5000, `Expected 276 up to 24 digits to finish quickly, took ${elapsed}ms`);
});

test('computeAliquotSequenceAsync matches sync and respects AbortSignal', async () => {
  const syncRes = computeAliquotSequence(138n, { maxSteps: 200, maxDigits: 20 });
  const asyncRes = await computeAliquotSequenceAsync(138n, { maxSteps: 200, maxDigits: 20 });
  assert.equal(asyncRes.classification, syncRes.classification);
  assert.equal(asyncRes.totalTerms, syncRes.totalTerms);
  assert.equal(asyncRes.peak.value, syncRes.peak.value);

  const controller = new AbortController();
  controller.abort();
  const cancelled = await computeAliquotSequenceAsync(276n, {
    maxSteps: 300,
    maxDigits: 28,
    signal: controller.signal,
  });
  assert.equal(cancelled.classification, 'cancelled');
});
