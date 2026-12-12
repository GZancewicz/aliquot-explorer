import { bigIntToApproxNumber, formatBigInt, log10BigInt } from './aliquot.js';

export class TrajectoryChart {
  constructor(canvas, tooltipEl, onSelectStep) {
    this.canvas = canvas;
    this.tooltipEl = tooltipEl;
    this.onSelectStep = onSelectStep;
    this.primary = null;
    this.compare = null;
    this.scale = 'log'; // 'log' | 'linear'
    this.selectedIndex = 0;
    this.hoverIndex = null;
    this.points = [];

    this._bindEvents();
  }

  setData({ primary, compare = null, scale = 'log', selectedIndex = 0 }) {
    this.primary = primary;
    this.compare = compare;
    this.scale = scale;
    this.selectedIndex = selectedIndex;
    this.render();
  }

  setSelectedIndex(idx) {
    this.selectedIndex = idx;
    this.render();
  }

  setScale(scale) {
    this.scale = scale;
    this.render();
  }

  _getVal(term) {
    if (this.scale === 'log') {
      return term.value === 0n ? 0 : log10BigInt(term.value);
    }
    return bigIntToApproxNumber(term.value);
  }

  _bindEvents() {
    this.canvas.addEventListener('mousemove', (e) => {
      if (!this.points.length) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      let bestIdx = null;
      let bestDist = Infinity;
      for (let i = 0; i < this.points.length; i++) {
        const pt = this.points[i];
        const dx = pt.x - x;
        const dy = pt.y - y;
        const dist = Math.hypot(dx, dy);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }

      if (bestIdx !== null && bestDist <= 40) {
        this.hoverIndex = bestIdx;
        this._showTooltip(this.points[bestIdx], rect.width);
      } else {
        this.hoverIndex = null;
        this.tooltipEl.classList.add('hidden');
      }
      this.render();
    });

    this.canvas.addEventListener('mouseleave', () => {
      this.hoverIndex = null;
      this.tooltipEl.classList.add('hidden');
      this.render();
    });

    this.canvas.addEventListener('click', () => {
      if (this.hoverIndex !== null && this.onSelectStep) {
        this.onSelectStep(this.hoverIndex);
      }
    });

    window.addEventListener('resize', () => this.render());
  }

  _showTooltip(pt, containerWidth) {
    const t = pt.term;
    const ratioStr =
      t.ratio === null || t.ratio === undefined
        ? '—'
        : t.value === 0n
        ? '0'
        : `${t.ratio.toFixed(4)}×`;

    const nextStr = t.properSum !== null ? formatBigInt(t.properSum, 22) : 'limit reached';
    this.tooltipEl.innerHTML = `
      <div class="tt-head">Step ${t.index} · ${t.kind}</div>
      <div class="tt-val">n = ${formatBigInt(t.value, 24)}</div>
      <div class="tt-val">s(n) = ${nextStr}</div>
      <div>Digits: ${t.digits} · Ratio: ${ratioStr}</div>
    `;
    this.tooltipEl.classList.remove('hidden');

    const ttWidth = 220;
    const left = pt.x + 14 + ttWidth > containerWidth ? Math.max(8, pt.x - ttWidth - 12) : pt.x + 14;
    const top = Math.max(8, pt.y - 44);
    this.tooltipEl.style.left = `${left}px`;
    this.tooltipEl.style.top = `${top}px`;
  }

  render() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const width = Math.max(300, Math.floor(rect.width));
    const height = Math.max(240, Math.floor(rect.height));
    const dpr = window.devicePixelRatio || 1;

    this.canvas.width = width * dpr;
    this.canvas.height = height * dpr;
    const ctx = this.canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const styles = getComputedStyle(document.documentElement);
    const cText = styles.getPropertyValue('--text').trim() || '#1b2230';
    const cMuted = styles.getPropertyValue('--text-muted').trim() || '#5b6475';
    const cBorder = styles.getPropertyValue('--border').trim() || '#dfdbd0';
    const cAccent = styles.getPropertyValue('--accent').trim() || '#1d4ed8';
    const cAbundant = styles.getPropertyValue('--abundant').trim() || '#d97706';
    const cDeficient = styles.getPropertyValue('--deficient').trim() || '#0284c7';
    const cCycle = styles.getPropertyValue('--cycle').trim() || '#7c3aed';
    const cCycleSoft = styles.getPropertyValue('--cycle-soft').trim() || 'rgba(124,58,237,0.12)';
    const cCompare = styles.getPropertyValue('--compare').trim() || '#db2777';

    ctx.clearRect(0, 0, width, height);

    if (!this.primary || !this.primary.terms.length) {
      this.points = [];
      return;
    }

    const pad = { top: 20, right: 20, bottom: 34, left: 62 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const primaryTerms = this.primary.terms;
    const compareTerms = this.compare ? this.compare.terms : [];

    const maxStep = Math.max(
      primaryTerms.length - 1,
      compareTerms.length > 0 ? compareTerms.length - 1 : 0,
      1
    );

    const allVals = [
      ...primaryTerms.map((t) => this._getVal(t)),
      ...compareTerms.map((t) => this._getVal(t)),
    ];
    let minY = Math.min(0, ...allVals);
    let maxY = Math.max(...allVals);
    if (!Number.isFinite(maxY) || maxY === minY) {
      maxY = minY + 1;
    }
    const ySpan = maxY - minY;
    const yMin = minY;
    const yMax = maxY + ySpan * 0.08;

    const xToPx = (step) => pad.left + (step / maxStep) * plotW;
    const yToPx = (val) => pad.top + plotH - ((val - yMin) / (yMax - yMin)) * plotH;

    // Cycle highlight band
    if (this.primary.cycleStart !== null && this.primary.cycleLength > 0) {
      const startX = xToPx(this.primary.cycleStart);
      const endX = xToPx(primaryTerms.length - 1);
      ctx.fillStyle = cCycleSoft;
      ctx.fillRect(startX, pad.top, Math.max(8, endX - startX + 8), plotH);
    }

    // Horizontal gridlines
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const yTicks = 5;
    for (let i = 0; i <= yTicks; i++) {
      const frac = i / yTicks;
      const val = yMin + frac * (yMax - yMin);
      const py = yToPx(val);
      ctx.strokeStyle = cBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, py);
      ctx.lineTo(width - pad.right, py);
      ctx.stroke();

      ctx.fillStyle = cMuted;
      const label =
        this.scale === 'log'
          ? val === 0
            ? '0'
            : `10^${val.toFixed(1)}`
          : val >= 1e6
          ? val.toExponential(1)
          : Math.round(val).toLocaleString();
      ctx.fillText(label, pad.left - 8, py);
    }

    // X axis labels
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const xTicks = Math.min(8, maxStep);
    for (let i = 0; i <= xTicks; i++) {
      const step = Math.round((i / Math.max(1, xTicks)) * maxStep);
      const px = xToPx(step);
      ctx.fillStyle = cMuted;
      ctx.fillText(`k=${step}`, px, pad.top + plotH + 10);
    }

    // Draw comparison line first (if active)
    if (compareTerms.length > 0) {
      ctx.save();
      ctx.strokeStyle = cCompare;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      compareTerms.forEach((t, idx) => {
        const px = xToPx(t.index);
        const py = yToPx(this._getVal(t));
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Draw primary trajectory line
    ctx.strokeStyle = cAccent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    this.points = primaryTerms.map((t, idx) => {
      const px = xToPx(t.index);
      const py = yToPx(this._getVal(t));
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
      return { x: px, y: py, term: t };
    });
    ctx.stroke();

    // Draw points
    const cycleStart = this.primary.cycleStart;
    const dense = primaryTerms.length > 140;
    for (let i = 0; i < this.points.length; i++) {
      const pt = this.points[i];
      const inCycle = cycleStart !== null && i >= cycleStart;
      const isSelected = i === this.selectedIndex;
      const isHover = i === this.hoverIndex;

      let fill = cDeficient;
      if (inCycle) fill = cCycle;
      else if (pt.term.kind === 'abundant') fill = cAbundant;

      const radius = isSelected || isHover ? 6 : dense ? 2.4 : 4;

      if (isHover) {
        ctx.strokeStyle = cMuted;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pt.x, pad.top);
        ctx.lineTo(pt.x, pad.top + plotH);
        ctx.stroke();
      }

      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
      ctx.fill();

      if (isSelected) {
        ctx.strokeStyle = cText;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, radius + 3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
}
