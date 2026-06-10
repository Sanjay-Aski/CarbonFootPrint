/**
 * Updates the Radial Gauge Meter
 * @param {string} elementId - ID of the path/circle fill
 * @param {number} value - current carbon value
 * @param {number} max - maximum scale value (e.g. 15000 kg)
 */
function updateRadialGauge(elementId, value, max) {
  const fillElement = document.getElementById(elementId);
  if (!fillElement) return;

  const percentage = Math.min(Math.max(value / max, 0), 1);
  const r = 80;
  const circumference = 2 * Math.PI * r; // ~502.65
  
  // Calculate offset. A full circle is stroke-dashoffset = 0 (completely filled).
  // Empty circle is stroke-dashoffset = circumference.
  const offset = circumference - (percentage * circumference);
  
  fillElement.style.strokeDasharray = `${circumference}`;
  fillElement.style.strokeDashoffset = `${offset}`;
}

/**
 * Draws a multi-segment SVG Donut Chart
 * @param {string} containerId - Donut container element
 * @param {object} data - object containing values {transport, energy, food, waste}
 */
function drawDonutChart(containerId, data) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const total = data.transport + data.energy + data.food + data.waste;
  if (total === 0) return;

  const categories = [
    { name: 'transport', val: data.transport, color: '#3b82f6' },
    { name: 'energy', val: data.energy, color: '#f59e0b' },
    { name: 'food', val: data.food, color: '#10b981' },
    { name: 'waste', val: data.waste, color: '#8b5cf6' }
  ];

  const r = 70;
  const circumference = 2 * Math.PI * r; // ~439.8
  let accumulatedPercent = 0;

  let svgHtml = `<svg class="donut-svg" viewBox="0 0 180 180">
    <defs>
      <filter id="glow" x="-10%" y="-10%" width="120%" height="120%">
        <feGaussianBlur stdDeviation="3" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>
    </defs>
    <circle cx="90" cy="90" r="${r}" fill="none" stroke="rgba(255,255,255,0.03)" stroke-width="14" />
  `;

  categories.forEach(cat => {
    const percent = cat.val / total;
    if (percent === 0) return;

    const dashoffset = circumference - (percent * circumference);
    const rotation = (accumulatedPercent * 360) - 90; // Start at top (-90deg)

    svgHtml += `
      <circle class="donut-segment" 
              cx="90" 
              cy="90" 
              r="${r}" 
              fill="none" 
              stroke="${cat.color}" 
              stroke-width="14" 
              stroke-dasharray="${circumference}" 
              stroke-dashoffset="${dashoffset}" 
              style="transform-origin: 90px 90px; transform: rotate(${rotation}deg);" 
              data-cat="${cat.name}"
              data-val="${Math.round(cat.val)}"
              data-percent="${Math.round(percent * 100)}%" />
    `;
    accumulatedPercent += percent;
  });

  svgHtml += `</svg>
    <div class="donut-center-text">
      <span class="donut-center-val" id="donut-center-value">${(total / 1000).toFixed(1)}t</span>
      <span class="donut-center-lbl" id="donut-center-label">CO₂ / Year</span>
    </div>
  `;

  container.innerHTML = svgHtml;

  // Add hover interactive feedback
  const segments = container.querySelectorAll('.donut-segment');
  const centerVal = container.querySelector('#donut-center-value');
  const centerLbl = container.querySelector('#donut-center-label');

  segments.forEach(seg => {
    seg.addEventListener('mouseenter', () => {
      const catName = seg.getAttribute('data-cat');
      const catVal = (parseFloat(seg.getAttribute('data-val')) / 1000).toFixed(2);
      const catPercent = seg.getAttribute('data-percent');
      
      centerVal.textContent = `${catVal}t`;
      centerVal.style.color = seg.getAttribute('stroke');
      centerLbl.textContent = `${catName} (${catPercent})`;
    });

    seg.addEventListener('mouseleave', () => {
      centerVal.textContent = `${(total / 1000).toFixed(1)}t`;
      centerVal.style.color = 'var(--text-main)';
      centerLbl.textContent = 'CO₂ / Year';
    });
  });
}

/**
 * Updates the heights and values of the baseline comparison bar chart
 * @param {number} baselineVal 
 * @param {number} currentVal 
 * @param {number} targetVal 
 */
function updateComparisonBars(baselineVal, currentVal, targetVal) {
  const maxVal = Math.max(baselineVal, currentVal, targetVal, 1000) * 1.1;

  const baselineCol = document.querySelector('.chart-bar-col.baseline');
  const currentCol = document.querySelector('.chart-bar-col.current');
  const targetCol = document.querySelector('.chart-bar-col.target');

  if (baselineCol) {
    const h = (baselineVal / maxVal) * 100;
    baselineCol.style.height = `${h}%`;
    baselineCol.setAttribute('data-val', `${(baselineVal / 1000).toFixed(1)}t`);
  }
  
  if (currentCol) {
    const h = (currentVal / maxVal) * 100;
    currentCol.style.height = `${h}%`;
    currentCol.setAttribute('data-val', `${(currentVal / 1000).toFixed(1)}t`);
  }
  
  if (targetCol) {
    const h = (targetVal / maxVal) * 100;
    targetCol.style.height = `${h}%`;
    targetCol.setAttribute('data-val', `${(targetVal / 1000).toFixed(1)}t`);
  }
}

// Expose charts functions
window.Charts = {
  updateRadialGauge,
  drawDonutChart,
  updateComparisonBars
};
