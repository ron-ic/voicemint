const CHART_COLORS = [
  '#0f766e',
  '#f59e0b',
  '#2563eb',
  '#dc2626',
  '#7c3aed',
  '#db2777',
  '#059669',
  '#64748b',
];

const PAYMENT_COLORS = {
  cash: '#0f766e',
  UPI: '#2563eb',
  card: '#f59e0b',
};

export function formatRupees(value) {
  const num = Number(value || 0);
  return '₹' + num.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/**
 * Renders an inline SVG pie/donut chart for category spending without any external CDN.
 */
export function renderCategoryPieChart(container, categories) {
  const active = (categories || []).filter((c) => Number(c.total) > 0);
  const total = active.reduce((sum, c) => sum + Number(c.total), 0);

  if (active.length === 0 || total <= 0) {
    container.innerHTML = '<p class="empty-state">No expenses this month yet.</p>';
    return;
  }

  const size = 200;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 84;
  const innerRadius = 46;

  let startAngle = -Math.PI / 2;
  const slices = active.map((item, idx) => {
    const color = CHART_COLORS[idx % CHART_COLORS.length];
    const fraction = Number(item.total) / total;
    const sweep = fraction * Math.PI * 2;
    const endAngle = startAngle + sweep;

    let pathSvg;
    if (active.length === 1 || fraction >= 0.999) {
      pathSvg = `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${color}"></circle>`;
    } else {
      const x1 = cx + radius * Math.cos(startAngle);
      const y1 = cy + radius * Math.sin(startAngle);
      const x2 = cx + radius * Math.cos(endAngle);
      const y2 = cy + radius * Math.sin(endAngle);
      const largeArc = sweep > Math.PI ? 1 : 0;
      const d = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
      pathSvg = `<path d="${d}" fill="${color}" stroke="#ffffff" stroke-width="2"></path>`;
    }

    startAngle = endAngle;
    return {
      ...item,
      color,
      pct: Math.round(fraction * 100),
      pathSvg,
    };
  });

  const svg = `
    <svg width="200" height="200" viewBox="0 0 ${size} ${size}" role="img" aria-label="Spending by category pie chart">
      ${slices.map((s) => s.pathSvg).join('')}
      <circle cx="${cx}" cy="${cy}" r="${innerRadius}" fill="#ffffff"></circle>
      <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="13" fill="#475569" font-weight="600">Total</text>
      <text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="16" fill="#0f172a" font-weight="800">${escapeHtml(formatRupees(total))}</text>
    </svg>
  `;

  const legend = slices
    .map(
      (s) => `
      <div class="legend-row">
        <span class="legend-left">
          <span class="dot" style="background:${s.color}"></span>
          <span>${escapeHtml(s.category)}</span>
        </span>
        <span><strong>${escapeHtml(formatRupees(s.total))}</strong> (${s.pct}%)</span>
      </div>
    `
    )
    .join('');

  container.innerHTML = `
    <div class="pie-layout">
      ${svg}
      <div class="chart-legend">${legend}</div>
    </div>
  `;
}

/**
 * Renders an inline SVG bar chart for recent daily spending.
 */
export function renderDailyBarChart(container, days) {
  if (!days || days.length === 0) {
    container.innerHTML = '<p class="empty-state">No daily data yet.</p>';
    return;
  }

  const maxVal = Math.max(...days.map((d) => Number(d.total)), 10);
  const width = 420;
  const height = 210;
  const padLeft = 14;
  const padRight = 14;
  const padTop = 28;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const slotW = plotW / days.length;
  const barW = Math.min(34, slotW * 0.56);

  const bars = days
    .map((day, idx) => {
      const val = Number(day.total || 0);
      const barH = val > 0 ? Math.max(6, (val / maxVal) * plotH) : 2;
      const x = padLeft + idx * slotW + (slotW - barW) / 2;
      const y = padTop + plotH - barH;
      const labelX = padLeft + idx * slotW + slotW / 2;
      const shortVal = val >= 1000 ? `₹${(val / 1000).toFixed(1)}k` : val > 0 ? `₹${Math.round(val)}` : '';
      const fill = val > 0 ? '#0f766e' : '#cbd5e1';

      return `
        <g>
          ${shortVal ? `<text x="${labelX.toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a">${escapeHtml(shortVal)}</text>` : ''}
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="6" fill="${fill}"></rect>
          <text x="${labelX.toFixed(1)}" y="${height - 12}" text-anchor="middle" font-size="11" font-weight="600" fill="#475569">${escapeHtml(day.label)}</text>
        </g>
      `;
    })
    .join('');

  container.innerHTML = `
    <svg class="svg-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Daily spending bar chart">
      <line x1="${padLeft}" y1="${padTop + plotH}" x2="${width - padRight}" y2="${padTop + plotH}" stroke="#cbd5e1" stroke-width="1.5"></line>
      ${bars}
    </svg>
  `;
}

/**
 * Renders the cash / UPI / card split bar and breakdown list.
 */
export function renderPaymentSplit(container, paymentRows) {
  const rows = paymentRows || [];
  const total = rows.reduce((sum, r) => sum + Number(r.total || 0), 0);

  if (total <= 0) {
    container.innerHTML = '<p class="empty-state">No payments recorded this month yet.</p>';
    return;
  }

  const segments = rows
    .filter((r) => Number(r.total) > 0)
    .map((r) => {
      const pct = (Number(r.total) / total) * 100;
      const color = PAYMENT_COLORS[r.payment_method] || '#64748b';
      return `<div style="width:${pct.toFixed(2)}%;background:${color};" title="${escapeHtml(r.payment_method)}: ${escapeHtml(formatRupees(r.total))}"></div>`;
    })
    .join('');

  const list = rows
    .map((r) => {
      const val = Number(r.total || 0);
      const pct = Math.round((val / total) * 100);
      const color = PAYMENT_COLORS[r.payment_method] || '#64748b';
      const label = r.payment_method === 'cash' ? 'Cash' : r.payment_method === 'card' ? 'Card' : 'UPI';
      return `
        <div class="split-row">
          <span class="split-name">
            <span class="dot" style="background:${color}"></span>
            <span>${label}</span>
          </span>
          <span><strong>${escapeHtml(formatRupees(val))}</strong> (${pct}%)</span>
        </div>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="split-bar">${segments}</div>
    <div class="split-list">${list}</div>
  `;
}
