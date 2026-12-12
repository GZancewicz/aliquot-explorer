import {
  LANDMARK_PRESETS,
  computeAliquotSequenceAsync,
  formatBigInt,
  formatFactorization,
  getProperDivisors,
} from './aliquot.js';
import { TrajectoryChart } from './chart.js';

const els = {
  form: document.getElementById('explore-form'),
  inputStart: document.getElementById('input-start'),
  inputCompare: document.getElementById('input-compare'),
  inputMaxSteps: document.getElementById('input-max-steps'),
  inputMaxDigits: document.getElementById('input-max-digits'),
  btnRun: document.getElementById('btn-run'),
  btnCancel: document.getElementById('btn-cancel'),
  btnRandom: document.getElementById('btn-random'),
  btnClearCompare: document.getElementById('btn-clear-compare'),
  btnShare: document.getElementById('btn-share'),
  shareLabel: document.getElementById('share-label'),
  btnTheme: document.getElementById('btn-theme'),
  themeIcon: document.getElementById('theme-icon'),
  themeLabel: document.getElementById('theme-label'),
  btnToggleGuide: document.getElementById('btn-toggle-guide'),
  guideToggleLabel: document.getElementById('guide-toggle-label'),
  introPanel: document.getElementById('intro-panel'),
  btnTry12: document.getElementById('btn-try-12'),
  glossaryTooltip: document.getElementById('glossary-tooltip'),
  statusBar: document.getElementById('status-bar'),
  errorBanner: document.getElementById('error-banner'),
  presetsGrid: document.getElementById('presets-grid'),
  presetFilterBtns: document.querySelectorAll('[data-preset-filter]'),
  classificationBanner: document.getElementById('classification-banner'),
  classificationBadge: document.getElementById('classification-badge'),
  classificationTitle: document.getElementById('classification-title'),
  classificationDesc: document.getElementById('classification-desc'),
  statLength: document.getElementById('stat-length'),
  statLengthSub: document.getElementById('stat-length-sub'),
  cardPeak: document.getElementById('card-peak'),
  statPeak: document.getElementById('stat-peak'),
  statPeakSub: document.getElementById('stat-peak-sub'),
  statCycle: document.getElementById('stat-cycle'),
  statCycleSub: document.getElementById('stat-cycle-sub'),
  statBalance: document.getElementById('stat-balance'),
  statBalanceSub: document.getElementById('stat-balance-sub'),
  canvas: document.getElementById('trajectory-canvas'),
  tooltip: document.getElementById('chart-tooltip'),
  scaleLog: document.getElementById('scale-log'),
  scaleLinear: document.getElementById('scale-linear'),
  legendCompare: document.getElementById('legend-compare'),
  legendCompareLabel: document.getElementById('legend-compare-label'),
  cyclePanel: document.getElementById('cycle-panel'),
  cycleSummaryPill: document.getElementById('cycle-summary-pill'),
  cycleDiagram: document.getElementById('cycle-diagram'),
  filterKind: document.getElementById('filter-kind'),
  termsTbody: document.getElementById('terms-tbody'),
  inspectorSubtitle: document.getElementById('inspector-subtitle'),
  inspectorBody: document.getElementById('inspector-body'),
  btnExploreFromTerm: document.getElementById('btn-explore-from-term'),
  btnExportCsv: document.getElementById('btn-export-csv'),
};

const state = {
  primary: null,
  compare: null,
  selectedStep: 0,
  scale: 'log',
  presetFilter: 'all',
  tableFilter: 'all',
  abortController: null,
};

const chart = new TrajectoryChart(els.canvas, els.tooltip, (stepIndex) => {
  selectStep(stepIndex, true);
});

const GLOSSARY = {
  'aliquot-sequence': {
    title: 'Aliquot Sequence',
    body: 'A chain of numbers where each term is the sum of all smaller whole numbers that divide the previous term evenly.',
  },
  'proper-divisors': {
    title: 'Proper Divisors',
    body: 'All positive whole numbers smaller than n that divide into n evenly with no remainder. Example for 12: 1, 2, 3, 4, and 6 (12 itself is excluded).',
  },
  'aliquot-sum': {
    title: 's(n) — Aliquot Sum',
    body: 'Shorthand for the sum of all proper divisors of n. For example, s(12) = 1 + 2 + 3 + 4 + 6 = 16.',
  },
  sigma: {
    title: 'σ(n) — Total Divisor Sum',
    body: 'The sum of ALL positive divisors of n, including n itself. Subtracting n gives the proper divisor sum: s(n) = σ(n) − n.',
  },
  abundant: {
    title: 'Abundant Number',
    body: 'A number whose proper divisors add up to MORE than the number itself (s(n) > n). The sequence steps upward from here.',
  },
  deficient: {
    title: 'Deficient Number',
    body: 'A number whose proper divisors add up to LESS than the number itself (s(n) < n). The sequence steps downward from here.',
  },
  perfect: {
    title: 'Perfect Number (Period 1)',
    body: 'A rare number equal to the sum of its proper divisors (s(n) = n), like 6 = 1 + 2 + 3. Once reached, the sequence repeats forever.',
  },
  aspiring: {
    title: 'Aspiring Number',
    body: 'A number that is not perfect itself, but whose sequence eventually lands on a perfect number (like 25 → 6 → 6…).',
  },
  amicable: {
    title: 'Amicable Pair (Period 2)',
    body: 'Two different numbers that each equal the sum of the other’s proper divisors (like 220 and 284), bouncing back and forth forever.',
  },
  sociable: {
    title: 'Sociable Cycle (Period ≥ 3)',
    body: 'A loop of 3 or more numbers where each term’s proper divisors sum to the next until returning to the start.',
  },
  terminating: {
    title: 'Terminating Sequence',
    body: 'A sequence that eventually reaches a prime number (whose only proper divisor is 1), drops to 1, and stops at 0.',
  },
  prime: {
    title: 'Prime Number',
    body: 'A whole number greater than 1 divisible only by 1 and itself. Its only proper divisor is 1, so s(p) = 1, and then s(1) = 0.',
  },
  'prime-factorization': {
    title: 'Prime Factorization',
    body: 'Breaking a number down into prime numbers multiplied together (e.g. 12 = 2² × 3). This lets us compute s(n) without listing millions of divisors.',
  },
  'open-fate': {
    title: 'Open Fate (Unknown)',
    body: 'A sequence whose long-term ending is still unknown to mathematicians—it grows beyond local limits without looping or terminating yet.',
  },
  'log-scale': {
    title: 'Log₁₀ Scale',
    body: 'Each vertical step multiplies by 10 instead of adding a fixed amount. Essential when a sequence jumps from 100 to hundreds of billions.',
  },
  'linear-scale': {
    title: 'Linear Scale',
    body: 'Standard evenly spaced number axis. Useful for small cycles, though a single huge spike will flatten smaller steps to the bottom.',
  },
  'cycle-member': {
    title: 'Periodic Cycle',
    body: 'A repeating loop of numbers. Once a sequence visits a number it has seen before, it repeats that exact loop forever.',
  },
  'growth-ratio': {
    title: 'Growth Ratio s(n) / n',
    body: 'How much the value changes in one step: above 1.000× grows (abundant), below 1.000× shrinks (deficient), and 1.000× stays fixed (perfect).',
  },
  'step-k': {
    title: 'Step k',
    body: 'How many divisor-sum steps have been taken from your starting number (k = 0 is the starting number n₀).',
  },
  'term-nk': {
    title: 'Term Value nₖ',
    body: 'The number reached at step k. Larger numbers show a digit-count badge (like 12d for 12 digits).',
  },
  'max-steps': {
    title: 'Max Steps Limit',
    body: 'Safety cap on how many iterations to compute before pausing, in case a sequence loops slowly or stays open.',
  },
  'max-digits': {
    title: 'Max Digits Limit',
    body: 'Safety cap on number size (up to 40 digits). Open sequences like 276 can grow very large and take longer to factor.',
  },
  'catalan-dickson': {
    title: 'Catalan–Dickson Conjecture',
    body: 'An unsolved 1888 math hypothesis claiming every aliquot sequence either ends at 0 or enters a cycle—never growing infinitely.',
  },
  'lehmer-five': {
    title: 'The Lehmer Five',
    body: 'The five starting numbers under 1,000 (276, 552, 564, 660, 966) whose ultimate fate remains unknown even after computing thousands of terms.',
  },
};

function tipSpan(text, termKey) {
  return `<span class="term-tip" tabindex="0" data-term="${termKey}">${text}</span>`;
}

function initGlossaryTooltips() {
  let activeTrigger = null;

  const positionTooltip = (trigger) => {
    const key = trigger.dataset.term;
    const customTip = trigger.dataset.tip;
    const entry = key ? GLOSSARY[key] : null;
    if (!entry && !customTip) return;

    els.glossaryTooltip.innerHTML = entry
      ? `<div class="glossary-tooltip-title">${entry.title}</div><div class="glossary-tooltip-body">${entry.body}</div>`
      : `<div class="glossary-tooltip-body">${customTip}</div>`;

    els.glossaryTooltip.classList.remove('hidden');

    const rect = trigger.getBoundingClientRect();
    const ttRect = els.glossaryTooltip.getBoundingClientRect();
    const pad = 10;

    let left = rect.left + rect.width / 2 - ttRect.width / 2;
    left = Math.max(pad, Math.min(window.innerWidth - ttRect.width - pad, left));

    let top = rect.top - ttRect.height - 8;
    if (top < pad) {
      top = Math.min(window.innerHeight - ttRect.height - pad, rect.bottom + 8);
    }

    els.glossaryTooltip.style.left = `${left}px`;
    els.glossaryTooltip.style.top = `${top}px`;
    activeTrigger = trigger;
  };

  const hideTooltip = () => {
    els.glossaryTooltip.classList.add('hidden');
    activeTrigger = null;
  };

  document.addEventListener('mouseover', (e) => {
    const trigger = e.target.closest('.term-tip');
    if (trigger) positionTooltip(trigger);
  });

  document.addEventListener('mouseout', (e) => {
    const trigger = e.target.closest('.term-tip');
    if (trigger && !trigger.contains(e.relatedTarget)) {
      hideTooltip();
    }
  });

  document.addEventListener('focusin', (e) => {
    const trigger = e.target.closest('.term-tip');
    if (trigger) positionTooltip(trigger);
  });

  document.addEventListener('focusout', (e) => {
    if (e.target.closest('.term-tip')) {
      hideTooltip();
    }
  });

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('.term-tip');
    if (trigger && !trigger.closest('button')) {
      if (activeTrigger === trigger) hideTooltip();
      else positionTooltip(trigger);
    } else if (!e.target.closest('.glossary-tooltip')) {
      hideTooltip();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hideTooltip();
  });

  window.addEventListener('scroll', hideTooltip, { passive: true });
}

function initGuideToggle() {
  const hidden = localStorage.getItem('aliquot-guide-hidden') === '1';
  setGuideVisible(!hidden);
}

function setGuideVisible(visible) {
  els.introPanel.classList.toggle('hidden', !visible);
  els.btnToggleGuide.setAttribute('aria-expanded', String(visible));
  els.guideToggleLabel.textContent = visible ? 'Hide guide' : 'What is this?';
  localStorage.setItem('aliquot-guide-hidden', visible ? '0' : '1');
}

function parsePositiveBigInt(raw) {
  const cleaned = raw.trim().replace(/[,\s_]/g, '');
  if (!/^\d+$/.test(cleaned)) {
    throw new Error('Please enter a positive integer (digits 0–9 only).');
  }
  const val = BigInt(cleaned);
  if (val < 1n) {
    throw new Error('Starting integer must be at least 1.');
  }
  return val;
}

function initTheme() {
  const saved = localStorage.getItem('aliquot-theme');
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const theme = saved || (prefersDark ? 'dark' : 'light');
  applyTheme(theme);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('aliquot-theme', theme);
  if (theme === 'dark') {
    els.themeIcon.textContent = '☀️';
    els.themeLabel.textContent = 'Light';
  } else {
    els.themeIcon.textContent = '🌙';
    els.themeLabel.textContent = 'Dark';
  }
  chart.render();
}

function renderPresets() {
  const currentStart = els.inputStart.value.trim().replace(/[,\s_]/g, '');
  const filtered = LANDMARK_PRESETS.filter((p) => {
    if (state.presetFilter === 'all') return true;
    if (state.presetFilter === 'perfect') {
      return p.category === 'perfect' || p.category === 'aspiring';
    }
    return p.category === state.presetFilter;
  });

  els.presetsGrid.innerHTML = '';
  for (const preset of filtered) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-card' + (currentStart === preset.n ? ' preset-active' : '');
    btn.innerHTML = `
      <div class="preset-card-top">
        <span class="preset-title">${preset.title}</span>
        <span class="preset-tag">${preset.tag}</span>
      </div>
      <p class="preset-note">${preset.note}</p>
    `;
    btn.addEventListener('click', () => {
      els.inputStart.value = preset.n;
      runExploration();
      els.classificationBanner.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    els.presetsGrid.appendChild(btn);
  }
}

function showError(msg) {
  els.errorBanner.textContent = msg;
  els.errorBanner.classList.remove('hidden');
}

function clearError() {
  els.errorBanner.textContent = '';
  els.errorBanner.classList.add('hidden');
}

function setRunning(running, message = '') {
  els.btnRun.classList.toggle('hidden', running);
  els.btnCancel.classList.toggle('hidden', !running);
  if (running) {
    els.statusBar.textContent = message || 'Computing sequence...';
    els.statusBar.classList.remove('hidden');
  } else {
    els.statusBar.classList.add('hidden');
  }
}

function syncUrlParams() {
  const url = new URL(window.location.href);
  const nVal = els.inputStart.value.trim().replace(/[,\s_]/g, '');
  const cmpVal = els.inputCompare.value.trim().replace(/[,\s_]/g, '');

  if (nVal) url.searchParams.set('n', nVal);
  else url.searchParams.delete('n');

  if (cmpVal) url.searchParams.set('cmp', cmpVal);
  else url.searchParams.delete('cmp');

  url.searchParams.set('scale', state.scale);
  url.searchParams.set('steps', els.inputMaxSteps.value);
  url.searchParams.set('digits', els.inputMaxDigits.value);

  window.history.replaceState({}, '', url);
}

async function runExploration() {
  clearError();
  let startVal;
  let compareVal = null;

  try {
    startVal = parsePositiveBigInt(els.inputStart.value);
    const cmpRaw = els.inputCompare.value.trim();
    if (cmpRaw) {
      compareVal = parsePositiveBigInt(cmpRaw);
      els.btnClearCompare.classList.remove('hidden');
    } else {
      els.btnClearCompare.classList.add('hidden');
    }
  } catch (err) {
    showError(err.message);
    return;
  }

  const maxSteps = Math.max(10, Math.min(1000, Number(els.inputMaxSteps.value) || 300));
  const maxDigits = Math.max(4, Math.min(40, Number(els.inputMaxDigits.value) || 28));
  els.inputMaxSteps.value = String(maxSteps);
  els.inputMaxDigits.value = String(maxDigits);

  if (state.abortController) {
    state.abortController.abort();
  }
  const controller = new AbortController();
  state.abortController = controller;

  syncUrlParams();
  renderPresets();
  setRunning(true, `Factoring and tracing n₀ = ${formatBigInt(startVal, 20)}...`);

  try {
    const primary = await computeAliquotSequenceAsync(startVal, {
      maxSteps,
      maxDigits,
      signal: controller.signal,
      onProgress: ({ step, digits }) => {
        els.statusBar.textContent = `Tracing n₀ = ${formatBigInt(startVal, 16)} · step ${step} (${digits} digits)...`;
      },
    });

    if (controller.signal.aborted) return;

    let compare = null;
    if (compareVal !== null) {
      els.statusBar.textContent = `Computing comparison sequence n₀ = ${formatBigInt(compareVal, 16)}...`;
      compare = await computeAliquotSequenceAsync(compareVal, {
        maxSteps,
        maxDigits,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
    }

    state.primary = primary;
    state.compare = compare;
    state.selectedStep = 0;

    renderAll();
  } catch (err) {
    showError(err.message || 'Failed to compute aliquot sequence.');
  } finally {
    if (state.abortController === controller) {
      state.abortController = null;
      setRunning(false);
    }
  }
}

function describeClassification(res) {
  const n0 = formatBigInt(res.start, 24);
  switch (res.classification) {
    case 'perfect':
      return {
        badge: `${tipSpan('Perfect', 'perfect')} (Period 1)`,
        badgeClass: 'badge-perfect',
        title: `${n0} is a perfect number`,
        desc: `Its proper divisors sum back to ${n0} itself, forming a fixed point at step 0.`,
      };
    case 'aspiring': {
      const target = formatBigInt(res.cycleTerms[0], 20);
      return {
        badge: tipSpan('Aspiring', 'aspiring'),
        badgeClass: 'badge-aspiring',
        title: `${n0} converges onto perfect number ${target}`,
        desc: `After ${res.cycleStart} step${res.cycleStart === 1 ? '' : 's'}, the sequence locks onto the fixed point ${target}.`,
      };
    }
    case 'amicable': {
      const pair = res.cycleTerms.map((v) => formatBigInt(v, 18)).join(' ↔ ');
      const prefix = res.cycleStart === 0 ? 'starts directly in' : `enters after ${res.cycleStart} steps`;
      return {
        badge: `${tipSpan('Amicable', 'amicable')} (Period 2)`,
        badgeClass: 'badge-amicable',
        title: `${n0} ${prefix} an amicable 2-cycle`,
        desc: `The sequence oscillates forever between ${pair}.`,
      };
    }
    case 'sociable': {
      const prefix =
        res.cycleStart === 0
          ? `is part of a ${res.cycleLength}-cycle`
          : `enters a ${res.cycleLength}-cycle at step ${res.cycleStart}`;
      return {
        badge: `${tipSpan('Sociable', 'sociable')} (Period ${res.cycleLength})`,
        badgeClass: 'badge-sociable',
        title: `${n0} ${prefix}`,
        desc: `After ${res.cycleStart} transient step${res.cycleStart === 1 ? '' : 's'}, it repeats through ${res.cycleLength} distinct terms.`,
      };
    }
    case 'terminating': {
      const via = res.primeBeforeUnit
        ? `via ${tipSpan('prime', 'prime')} ${formatBigInt(res.primeBeforeUnit, 20)} → 1 → 0`
        : 'reaching 0';
      return {
        badge: tipSpan('Terminating', 'terminating'),
        badgeClass: 'badge-terminating',
        title: `${n0} terminates in ${res.totalTerms - 1} steps`,
        desc: `The sequence decays ${via}.`,
      };
    }
    case 'stopped-digits':
      return {
        badge: tipSpan('Digit Bound Reached', 'max-digits'),
        badgeClass: 'badge-open',
        title: `${n0} exceeded ${els.inputMaxDigits.value} digits at step ${res.totalTerms - 1}`,
        desc: `No cycle or termination was found within the local digit limit. Increase Max Digits to trace further.`,
      };
    case 'stopped-steps':
      return {
        badge: tipSpan('Step Bound Reached', 'max-steps'),
        badgeClass: 'badge-open',
        title: `${n0} reached ${els.inputMaxSteps.value} steps without closing`,
        desc: `Increase Max Steps to continue tracing this trajectory.`,
      };
    case 'stopped-timeout':
      return {
        badge: 'Factorization Timeout',
        badgeClass: 'badge-open',
        title: `${n0} hit a large composite at step ${res.totalTerms - 1}`,
        desc: `A term resisted rapid factorization within the per-step browser budget.`,
      };
    case 'cancelled':
      return {
        badge: 'Stopped',
        badgeClass: 'badge-open',
        title: `Computation stopped at step ${res.totalTerms - 1}`,
        desc: `Partial trajectory up to cancellation is shown below.`,
      };
    default:
      return {
        badge: 'Unknown',
        badgeClass: '',
        title: n0,
        desc: '',
      };
  }
}

function renderAll() {
  const res = state.primary;
  if (!res) return;

  // Classification banner
  const info = describeClassification(res);
  els.classificationBanner.setAttribute('data-kind', res.classification);
  els.classificationBadge.className = `badge ${info.badgeClass}`;
  els.classificationBadge.innerHTML = info.badge;
  els.classificationTitle.textContent = info.title;
  els.classificationDesc.innerHTML = info.desc;

  // Stat cards
  els.statLength.textContent = `${res.totalTerms} terms`;
  els.statLengthSub.textContent = `Steps k = 0 to ${Math.max(0, res.totalTerms - 1)}`;

  els.statPeak.textContent = formatBigInt(res.peak.value, 20);
  els.statPeakSub.textContent = `At step k = ${res.peak.index} (${res.peak.digits} digits) · click to inspect`;

  if (res.cycleLength > 0) {
    els.statCycle.textContent = `Period ${res.cycleLength}`;
    els.statCycleSub.textContent = `Enters cycle at step k = ${res.cycleStart}`;
  } else if (res.classification === 'terminating') {
    els.statCycle.textContent = '0 (Terminated)';
    els.statCycleSub.textContent = res.primeBeforeUnit
      ? `Last prime: ${formatBigInt(res.primeBeforeUnit, 18)}`
      : 'Ended at unit';
  } else {
    els.statCycle.textContent = 'Open / Unclosed';
    els.statCycleSub.textContent = `Final term has ${res.terms[res.terms.length - 1]?.digits ?? 0} digits`;
  }

  let abundantCount = 0;
  let deficientCount = 0;
  for (const t of res.terms) {
    if (t.kind === 'abundant') abundantCount++;
    else if (t.kind === 'deficient' || t.kind === 'prime') deficientCount++;
  }
  els.statBalance.textContent = `${abundantCount} / ${deficientCount}`;
  els.statBalanceSub.textContent = 'Abundant vs. deficient steps';

  // Comparison legend
  if (state.compare) {
    els.legendCompare.classList.remove('hidden');
    els.legendCompareLabel.textContent = `Compare: n₀ = ${formatBigInt(state.compare.start, 16)}`;
  } else {
    els.legendCompare.classList.add('hidden');
  }

  // Cycle diagram
  renderCycleDiagram(res);

  // Chart
  chart.setData({
    primary: res,
    compare: state.compare,
    scale: state.scale,
    selectedIndex: state.selectedStep,
  });

  // Table & Inspector
  renderTable();
  renderInspector();
}

function renderCycleDiagram(res) {
  if (!res.cycleLength || !res.cycleTerms.length) {
    els.cyclePanel.classList.add('hidden');
    els.cycleDiagram.innerHTML = '';
    return;
  }

  els.cyclePanel.classList.remove('hidden');
  els.cycleSummaryPill.textContent = `Period ${res.cycleLength} · starts at k = ${res.cycleStart}`;
  els.cycleDiagram.innerHTML = '';

  res.cycleTerms.forEach((val, i) => {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'cycle-node';
    node.textContent = formatBigInt(val, 18);
    node.title = `Inspect step k = ${res.cycleStart + i}`;
    node.addEventListener('click', () => selectStep(res.cycleStart + i, true));
    els.cycleDiagram.appendChild(node);

    const arrow = document.createElement('span');
    arrow.className = 'cycle-arrow';
    arrow.textContent = '→';
    els.cycleDiagram.appendChild(arrow);
  });

  const loopBack = document.createElement('span');
  loopBack.className = 'cycle-node';
  loopBack.textContent = `${formatBigInt(res.cycleTerms[0], 18)} ↺`;
  loopBack.addEventListener('click', () => selectStep(res.cycleStart, true));
  els.cycleDiagram.appendChild(loopBack);
}

function renderTable() {
  const res = state.primary;
  if (!res) return;

  const filter = state.tableFilter;
  const cycleStart = res.cycleStart;

  els.termsTbody.innerHTML = '';
  const frag = document.createDocumentFragment();

  for (const t of res.terms) {
    const inCycle = cycleStart !== null && t.index >= cycleStart;
    if (filter === 'abundant' && t.kind !== 'abundant') continue;
    if (filter === 'deficient' && t.kind !== 'deficient' && t.kind !== 'prime') continue;
    if (filter === 'prime' && t.kind !== 'prime') continue;
    if (filter === 'cycle' && !inCycle) continue;

    const tr = document.createElement('tr');
    tr.dataset.step = String(t.index);
    if (t.index === state.selectedStep) tr.classList.add('row-selected');
    if (inCycle) tr.classList.add('row-cycle');

    const ratioText =
      t.ratio === null || t.ratio === undefined
        ? '—'
        : t.value === 0n
        ? '0'
        : `${t.ratio.toFixed(3)}×`;

    const digitPill = t.digits >= 7 ? `<span class="digit-pill">${t.digits}d</span>` : '';

    tr.innerHTML = `
      <td class="mono">${t.index}</td>
      <td class="mono">${formatBigInt(t.value, 22)}${digitPill}</td>
      <td class="mono">${formatFactorization(t.factors)}</td>
      <td class="mono">${ratioText}</td>
    `;

    tr.addEventListener('click', () => selectStep(t.index, false));
    frag.appendChild(tr);
  }

  els.termsTbody.appendChild(frag);
}

function selectStep(stepIndex, scrollTable = false) {
  if (!state.primary) return;
  const clamped = Math.max(0, Math.min(state.primary.terms.length - 1, stepIndex));
  state.selectedStep = clamped;
  chart.setSelectedIndex(clamped);

  const rows = els.termsTbody.querySelectorAll('tr');
  for (const row of rows) {
    const isSel = Number(row.dataset.step) === clamped;
    row.classList.toggle('row-selected', isSel);
    if (isSel && scrollTable) {
      row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  renderInspector();
}

function renderInspector() {
  const res = state.primary;
  if (!res || !res.terms.length) return;

  const term = res.terms[state.selectedStep] || res.terms[0];
  els.inspectorSubtitle.textContent = `Step k = ${term.index} of ${res.totalTerms - 1}`;

  if (term.value >= 1n && term.index > 0) {
    els.btnExploreFromTerm.classList.remove('hidden');
  } else {
    els.btnExploreFromTerm.classList.add('hidden');
  }

  const kindBadgeMap = {
    abundant: { label: `${tipSpan('Abundant', 'abundant')} (s(n) > n)`, cls: 'badge-abundant' },
    deficient: { label: `${tipSpan('Deficient', 'deficient')} (s(n) < n)`, cls: 'badge-deficient' },
    prime: { label: `${tipSpan('Prime', 'prime')} (s(n) = 1)`, cls: 'badge-prime' },
    perfect: { label: `${tipSpan('Perfect', 'perfect')} (s(n) = n)`, cls: 'badge-perfect' },
    unit: { label: 'Unit (1)', cls: 'badge-deficient' },
    zero: { label: 'Zero (Terminal)', cls: 'badge-terminating' },
    'limit-exceeded': { label: tipSpan('Digit Bound Reached', 'max-digits'), cls: 'badge-open' },
    timeout: { label: 'Factorization Timeout', cls: 'badge-open' },
  };

  const badgeInfo = kindBadgeMap[term.kind] || { label: term.kind, cls: '' };

  let divisorsHtml = '<p class="panel-subtitle">No proper divisors.</p>';
  if (term.factors && term.value > 1n) {
    const divInfo = getProperDivisors(term.factors, term.value, 256);
    if (divInfo.truncated) {
      divisorsHtml = `<p class="panel-subtitle">${divInfo.total.toLocaleString()} proper divisors (list omitted above 256 divisors).</p>`;
    } else {
      divisorsHtml = `
        <div class="divisors-chips">
          ${divInfo.divisors.map((d) => `<span class="div-chip">${d.toLocaleString()}</span>`).join('')}
        </div>
      `;
    }
  }

  const pct =
    term.ratio === null || term.ratio === undefined
      ? 0
      : Math.max(2, Math.min(100, term.ratio * 50));
  const barColor =
    term.kind === 'abundant'
      ? 'var(--abundant)'
      : term.kind === 'perfect'
      ? 'var(--perfect)'
      : 'var(--deficient)';

  const fullValStr = term.value.toString();
  const sStr = term.properSum !== null ? term.properSum.toString() : 'Not computed (limit reached)';
  const sigmaStr = term.sigma !== null ? term.sigma.toString() : '—';

  els.inspectorBody.innerHTML = `
    <div class="inspector-value-box">
      <div class="inspector-value-header">
        <span class="badge ${badgeInfo.cls}">${badgeInfo.label}</span>
        <button id="btn-copy-term" class="btn btn-ghost btn-sm" type="button">Copy n<sub>k</sub></button>
      </div>
      <div class="inspector-big-num">${fullValStr}</div>
    </div>

    <dl class="inspector-kv">
      <dt>Digits</dt>
      <dd>${term.digits}</dd>
      <dt>${tipSpan('Prime Factors', 'prime-factorization')}</dt>
      <dd>${formatFactorization(term.factors)}</dd>
      <dt>${tipSpan('σ(n)', 'sigma')} total sum</dt>
      <dd>${sigmaStr}</dd>
      <dt>${tipSpan('s(n)', 'aliquot-sum')} = σ(n) − n</dt>
      <dd>${sStr}</dd>
      <dt>${tipSpan('Proper divisors', 'proper-divisors')}</dt>
      <dd>${term.properDivisorCount !== null ? term.properDivisorCount.toLocaleString() : '—'}</dd>
    </dl>

    <div class="abundance-bar-wrap">
      <div class="abundance-bar-labels">
        <span>${tipSpan('Ratio s(n) / n', 'growth-ratio')}</span>
        <span class="mono">${term.ratio !== null ? term.ratio.toFixed(4) + '×' : '—'}</span>
      </div>
      <div class="abundance-track">
        <div class="abundance-fill" style="width:${pct}%;background:${barColor}"></div>
      </div>
    </div>

    <div class="divisors-box">
      <h4>${tipSpan('Proper Divisors', 'proper-divisors')}</h4>
      ${divisorsHtml}
    </div>
  `;

  const copyBtn = document.getElementById('btn-copy-term');
  copyBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(fullValStr);
      copyBtn.textContent = 'Copied!';
      setTimeout(() => {
        copyBtn.textContent = 'Copy nₖ';
      }, 1400);
    } catch {
      copyBtn.textContent = 'Copy failed';
    }
  });
}

function exportCsv() {
  if (!state.primary) return;
  const rows = [['step', 'value', 'digits', 'kind', 'factorization', 'proper_sum', 'ratio']];
  for (const t of state.primary.terms) {
    rows.push([
      t.index,
      t.value.toString(),
      t.digits,
      t.kind,
      formatFactorization(t.factors),
      t.properSum !== null ? t.properSum.toString() : '',
      t.ratio !== null ? t.ratio.toFixed(6) : '',
    ]);
  }
  const csv = rows
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `aliquot-${state.primary.start.toString()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function bindEvents() {
  els.form.addEventListener('submit', (e) => {
    e.preventDefault();
    runExploration();
  });

  els.btnCancel.addEventListener('click', () => {
    if (state.abortController) {
      state.abortController.abort();
      setRunning(false);
    }
  });

  els.btnRandom.addEventListener('click', () => {
    const n = Math.floor(Math.random() * 1990) + 10;
    els.inputStart.value = String(n);
    runExploration();
  });

  els.btnClearCompare.addEventListener('click', () => {
    els.inputCompare.value = '';
    runExploration();
  });

  els.btnTheme.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  });

  els.btnToggleGuide.addEventListener('click', () => {
    const isHidden = els.introPanel.classList.contains('hidden');
    setGuideVisible(isHidden);
  });

  els.btnTry12.addEventListener('click', () => {
    els.inputStart.value = '12';
    runExploration();
  });

  els.btnShare.addEventListener('click', async () => {
    syncUrlParams();
    try {
      await navigator.clipboard.writeText(window.location.href);
      els.shareLabel.textContent = 'Copied!';
      setTimeout(() => {
        els.shareLabel.textContent = 'Share URL';
      }, 1500);
    } catch {
      els.shareLabel.textContent = 'URL Ready';
    }
  });

  els.presetFilterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.presetFilter = btn.dataset.presetFilter;
      els.presetFilterBtns.forEach((b) => b.classList.toggle('chip-active', b === btn));
      renderPresets();
    });
  });

  els.scaleLog.addEventListener('click', () => {
    state.scale = 'log';
    els.scaleLog.classList.add('seg-active');
    els.scaleLinear.classList.remove('seg-active');
    chart.setScale('log');
    syncUrlParams();
  });

  els.scaleLinear.addEventListener('click', () => {
    state.scale = 'linear';
    els.scaleLinear.classList.add('seg-active');
    els.scaleLog.classList.remove('seg-active');
    chart.setScale('linear');
    syncUrlParams();
  });

  els.filterKind.addEventListener('change', () => {
    state.tableFilter = els.filterKind.value;
    renderTable();
  });

  els.cardPeak.addEventListener('click', () => {
    if (state.primary) {
      selectStep(state.primary.peak.index, true);
    }
  });

  els.btnExploreFromTerm.addEventListener('click', () => {
    if (!state.primary) return;
    const term = state.primary.terms[state.selectedStep];
    if (term && term.value >= 1n) {
      els.inputStart.value = term.value.toString();
      runExploration();
    }
  });

  els.btnExportCsv.addEventListener('click', exportCsv);
}

function loadFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const n = params.get('n');
  const cmp = params.get('cmp');
  const scale = params.get('scale');
  const steps = params.get('steps');
  const digits = params.get('digits');

  if (n) els.inputStart.value = n;
  if (cmp) els.inputCompare.value = cmp;
  if (steps) els.inputMaxSteps.value = steps;
  if (digits) els.inputMaxDigits.value = digits;
  if (scale === 'linear' || scale === 'log') {
    state.scale = scale;
    els.scaleLog.classList.toggle('seg-active', scale === 'log');
    els.scaleLinear.classList.toggle('seg-active', scale === 'linear');
  }
}

initTheme();
initGuideToggle();
initGlossaryTooltips();
bindEvents();
loadFromUrl();
renderPresets();
runExploration();
