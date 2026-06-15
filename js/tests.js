/**
 * EcoTrace Test Suite
 * Lightweight vanilla JS unit + integration tests with an in-app UI runner.
 * Covers: CarbonCalculator, StateManager, EcoPlanner, Accessibility Checks
 */

const EcoTests = (() => {
  // ─── Test Registry ────────────────────────────────────────────────────────
  const suites = [];
  let passed = 0;
  let failed = 0;

  function suite(name, tests) {
    suites.push({ name, tests });
  }

  function assert(description, condition) {
    if (condition) {
      passed++;
      return { ok: true, description };
    } else {
      failed++;
      return { ok: false, description };
    }
  }

  function assertEqual(description, actual, expected) {
    const ok = actual === expected;
    if (!ok) failed++;
    else passed++;
    return { ok, description, actual, expected };
  }

  function assertRange(description, actual, min, max) {
    const ok = actual >= min && actual <= max;
    if (!ok) failed++;
    else passed++;
    return { ok, description, actual, min, max };
  }

  // ─── Test Suites ──────────────────────────────────────────────────────────

  // SUITE 1: Carbon Calculator Math
  suite('CarbonCalculator — Emission Factors', [
    () => {
      const result = window.CarbonCalculator.calculateCarbon({
        carDistance: '0', carType: 'petrol', transitDistance: '0',
        flightHours: '0', electricityKwh: '0', electricityClean: 'no',
        heatingFuel: '0', heatingType: 'gas', dietType: 'average', recycleRate: 'average'
      });
      return assert('Zero inputs should not produce negative emissions', result.total >= 0);
    },
    () => {
      const result = window.CarbonCalculator.calculateCarbon({
        carDistance: '100', carType: 'petrol', transitDistance: '0',
        flightHours: '0', electricityKwh: '0', electricityClean: 'no',
        heatingFuel: '0', heatingType: 'gas', dietType: 'average', recycleRate: 'average'
      });
      // 100 km/week * 52 * 0.17 = 884 kg/yr just from car
      return assertRange('Petrol car 100km/week transport should be ~884 kg CO2', result.transport, 800, 950);
    },
    () => {
      const ev = window.CarbonCalculator.calculateCarbon({
        carDistance: '100', carType: 'electric', transitDistance: '0',
        flightHours: '0', electricityKwh: '0', electricityClean: 'no',
        heatingFuel: '0', heatingType: 'gas', dietType: 'average', recycleRate: 'average'
      });
      const petrol = window.CarbonCalculator.calculateCarbon({
        carDistance: '100', carType: 'petrol', transitDistance: '0',
        flightHours: '0', electricityKwh: '0', electricityClean: 'no',
        heatingFuel: '0', heatingType: 'gas', dietType: 'average', recycleRate: 'average'
      });
      return assert('EV should emit less CO2 than petrol for same distance', ev.transport < petrol.transport);
    },
    () => {
      const vegan = window.CarbonCalculator.calculateCarbon({
        carDistance: '0', carType: 'petrol', transitDistance: '0',
        flightHours: '0', electricityKwh: '0', electricityClean: 'no',
        heatingFuel: '0', heatingType: 'gas', dietType: 'vegan', recycleRate: 'average'
      });
      const meatLover = window.CarbonCalculator.calculateCarbon({
        carDistance: '0', carType: 'petrol', transitDistance: '0',
        flightHours: '0', electricityKwh: '0', electricityClean: 'no',
        heatingFuel: '0', heatingType: 'gas', dietType: 'meatLover', recycleRate: 'average'
      });
      return assert('Vegan diet should have lower food emissions than meat-lover', vegan.food < meatLover.food);
    },
    () => {
      const renewables = window.CarbonCalculator.calculateCarbon({
        carDistance: '0', carType: 'petrol', transitDistance: '0',
        flightHours: '0', electricityKwh: '500', electricityClean: 'yes',
        heatingFuel: '0', heatingType: 'gas', dietType: 'average', recycleRate: 'average'
      });
      const grid = window.CarbonCalculator.calculateCarbon({
        carDistance: '0', carType: 'petrol', transitDistance: '0',
        flightHours: '0', electricityKwh: '500', electricityClean: 'no',
        heatingFuel: '0', heatingType: 'gas', dietType: 'average', recycleRate: 'average'
      });
      return assert('Renewable electricity should emit less than standard grid', renewables.energy < grid.energy);
    },
    () => {
      const result = window.CarbonCalculator.calculateCarbon({
        carDistance: '200', carType: 'diesel', transitDistance: '50',
        flightHours: '20', electricityKwh: '500', electricityClean: 'no',
        heatingFuel: '100', heatingType: 'oil', dietType: 'meatLover', recycleRate: 'high'
      });
      const sum = result.transport + result.energy + result.food + result.waste;
      return assertRange(
        'Total should roughly equal sum of categories (within 1 kg rounding)',
        Math.abs(result.total - sum), 0, 5
      );
    },
    () => {
      const grade = window.CarbonCalculator.getCarbonGrade(2000);
      return assert('Grade for 2000kg should have a title and color', !!(grade.title && grade.color));
    },
    () => {
      const lowGrade = window.CarbonCalculator.getCarbonGrade(1000);
      const highGrade = window.CarbonCalculator.getCarbonGrade(15000);
      return assert('High footprint should have different grade than low footprint', lowGrade.title !== highGrade.title);
    }
  ]);

  // SUITE 2: StateManager — Schema Validation & Integrity
  suite('StateManager — Schema & Integrity', [
    () => {
      const sm = window.StateManager;
      return assert('StateManager should be globally available', !!sm);
    },
    () => {
      const sm = window.StateManager;
      const clean = sm.validateProfileSchema({
        inputs: { carDistance: '9999999', carType: 'petrol' },
        created: Date.now()
      });
      return assert('Profile schema should cap carDistance at 10000', clean.inputs.carDistance <= 10000);
    },
    () => {
      const sm = window.StateManager;
      const clean = sm.validateProfileSchema({
        inputs: { carType: 'spaceship' }, // invalid type
        created: Date.now()
      });
      return assert('Invalid carType "spaceship" should fallback to "petrol"', clean.inputs.carType === 'petrol');
    },
    () => {
      const sm = window.StateManager;
      const bad = sm.validatePlannerSchema({ xp: -500, level: 0, loggedActions: 'not-an-array' });
      return assert('Negative XP should be clamped to 0', bad.xp === 0);
    },
    () => {
      const sm = window.StateManager;
      const corrupted = sm.validatePlannerSchema({ xp: 200, level: 1, loggedActions: [], unlockedBadges: [], cumulativeCO2Saved: 0, streak: 0, lastActiveDate: null, treesPlanted: 0 });
      // 200 XP = level 3 (floor(200/100)+1=3), not level 1
      return assert('Self-healing: level should be corrected to match XP (200xp = lvl 3)', corrupted.level === 3);
    },
    () => {
      const sm = window.StateManager;
      const data = { profile: { inputs: { carDistance: 100 }, created: Date.now() }, planner: { xp: 50 } };
      const checksum = sm.calculateChecksum(data);
      return assert('Checksum should be a non-empty hex string', typeof checksum === 'string' && checksum.length > 0);
    },
    () => {
      const sm = window.StateManager;
      const data = { profile: null, planner: { xp: 0, level: 1, streak: 0, lastActiveDate: null, treesPlanted: 0, loggedActions: [], unlockedBadges: [], cumulativeCO2Saved: 0 } };
      const backup = sm.exportBackup();
      const parsed = JSON.parse(backup);
      return assert('Exported backup should have checksum field', !!parsed.checksum);
    },
    () => {
      const sm = window.StateManager;
      // Tamper with backup
      const backup = sm.exportBackup();
      const parsed = JSON.parse(backup);
      parsed.data.planner.xp = 9999999; // tamper
      // checksum NOT updated — should fail
      const result = sm.importBackup(JSON.stringify(parsed));
      return assert('Tampered backup should fail checksum validation', !result.success);
    },
    () => {
      const sm = window.StateManager;
      let called = false;
      const unsub = sm.subscribe(() => { called = true; });
      sm.setPlanner({ ...sm.getPlanner(), xp: sm.getPlanner().xp }); // trigger notify
      unsub();
      return assert('Subscriber callback should fire on state change', called);
    },
    () => {
      const sm = window.StateManager;
      const unsub = sm.subscribe(() => { });
      const countBefore = sm.subscribers.length;
      unsub();
      const countAfter = sm.subscribers.length;
      return assert('Unsubscribe should reduce subscriber count', countAfter < countBefore);
    }
  ]);

  // SUITE 3: EcoPlanner — Gamification Logic
  suite('EcoPlanner — Gamification & Habit Logic', [
    () => {
      return assert('EcoPlanner should be globally available', !!window.EcoPlanner);
    },
    () => {
      return assert('EcoHabits registry should have at least 5 habits', Object.keys(window.EcoHabits).length >= 5);
    },
    () => {
      return assert('EcoBadges registry should have at least 4 badges', Object.keys(window.EcoBadges).length >= 4);
    },
    () => {
      const habit = window.EcoHabits['bike_walk'];
      return assert('bike_walk habit should have positive CO2 savings', habit && habit.co2 > 0);
    },
    () => {
      const habit = window.EcoHabits['bike_walk'];
      return assert('bike_walk habit should have positive XP points', habit && habit.points > 0);
    },
    () => {
      const planner = window.EcoPlanner;
      const stateBefore = JSON.parse(JSON.stringify(planner.state));
      const action = planner.logAction('unplug_standby');
      const stateAfter = planner.state;
      // Restore original state after test
      window.StateManager.setPlanner(stateBefore);
      return assert('logAction should return an action object', action && typeof action.id === 'string');
    },
    () => {
      const planner = window.EcoPlanner;
      const stateBefore = JSON.parse(JSON.stringify(planner.state));
      const xpBefore = stateBefore.xp;
      planner.logAction('meatless_meal');
      const xpAfter = planner.state.xp;
      window.StateManager.setPlanner(stateBefore);
      return assert('Logging meatless_meal should increase XP', xpAfter > xpBefore);
    },
    () => {
      const planner = window.EcoPlanner;
      const stateBefore = JSON.parse(JSON.stringify(planner.state));
      // Force enough XP for tree but ensure none planted
      const richState = { ...stateBefore, xp: 200, treesPlanted: 0 };
      window.StateManager.setPlanner(richState);
      const result = planner.plantTree();
      window.StateManager.setPlanner(stateBefore);
      return assert('plantTree should succeed when XP >= 50', result.success === true);
    },
    () => {
      const planner = window.EcoPlanner;
      const stateBefore = JSON.parse(JSON.stringify(planner.state));
      const poorState = { ...stateBefore, xp: 10, treesPlanted: 0 };
      window.StateManager.setPlanner(poorState);
      const result = planner.plantTree();
      window.StateManager.setPlanner(stateBefore);
      return assert('plantTree should fail when XP < 50', result.success === false);
    },
    () => {
      const planner = window.EcoPlanner;
      const offset = planner.getAnnualOffset();
      return assert('getAnnualOffset should return a non-negative number', typeof offset === 'number' && offset >= 0);
    }
  ]);

  // SUITE 4: Accessibility DOM Checks
  suite('Accessibility — DOM Structure Audit', [
    () => {
      const nav = document.querySelector('nav[aria-label]');
      return assert('Main navigation should have aria-label attribute', !!nav);
    },
    () => {
      const main = document.querySelector('main[id]');
      return assert('Main content area should have an id for skip link targeting', !!main);
    },
    () => {
      const skipLink = document.querySelector('.skip-to-content');
      return assert('Skip-to-content link should be present in DOM', !!skipLink);
    },
    () => {
      const liveRegion = document.getElementById('aria-live-region');
      return assert('ARIA live region should exist for screen reader announcements', !!liveRegion);
    },
    () => {
      const sections = document.querySelectorAll('.view-section');
      let allHaveLabels = true;
      sections.forEach(s => {
        if (!s.getAttribute('aria-labelledby') && !s.getAttribute('aria-label')) {
          allHaveLabels = false;
        }
      });
      return assert('All view sections should have aria-labelledby or aria-label', allHaveLabels);
    },
    () => {
      const navBtns = document.querySelectorAll('.nav-item button');
      let allHaveAria = true;
      navBtns.forEach(btn => {
        if (!btn.getAttribute('aria-label') && !btn.querySelector('span')) {
          allHaveAria = false;
        }
      });
      return assert('All nav buttons should have accessible labels', allHaveAria);
    },
    () => {
      const sliders = document.querySelectorAll('input[type="range"]');
      let allLabelled = true;
      sliders.forEach(s => {
        if (!s.getAttribute('aria-label') && !s.getAttribute('aria-labelledby') && !document.querySelector(`label[for="${s.id}"]`)) {
          allLabelled = false;
        }
      });
      return assert('All range sliders should be labelled for screen readers', allLabelled);
    },
    () => {
      const sliders = document.querySelectorAll('input[type="range"]');
      let allHaveAriaValues = true;
      sliders.forEach(s => {
        if (!s.hasAttribute('aria-valuemin') || !s.hasAttribute('aria-valuemax') || !s.hasAttribute('aria-valuenow')) {
          allHaveAriaValues = false;
        }
      });
      return assert('All range sliders should have aria-valuemin, aria-valuemax, aria-valuenow', allHaveAriaValues);
    },
    () => {
      const svgs = document.querySelectorAll('svg:not([aria-hidden])');
      return assert('Decorative SVGs should have aria-hidden="true"', svgs.length === 0);
    },
    () => {
      const htmlEl = document.querySelector('html');
      return assert('HTML element should have lang attribute set', htmlEl && htmlEl.getAttribute('lang') === 'en');
    },
    () => {
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      return assert('Page should declare theme-color meta for mobile browsers', !!metaTheme);
    },
    () => {
      const metaViewport = document.querySelector('meta[name="viewport"]');
      return assert('Viewport meta tag should be present', !!metaViewport);
    }
  ]);

  // ─── Test Runner & UI Renderer ─────────────────────────────────────────────
  function run() {
    passed = 0;
    failed = 0;
    const results = [];

    suites.forEach(s => {
      const suiteResults = s.tests.map(t => {
        try {
          return t();
        } catch (e) {
          failed++;
          return { ok: false, description: `[EXCEPTION] ${e.message}` };
        }
      });
      results.push({ name: s.name, tests: suiteResults });
    });

    return { results, passed, failed, total: passed + failed };
  }

  function renderUI() {
    const existing = document.getElementById('ecotrace-test-panel');
    if (existing) existing.remove();

    const report = run();
    const passRate = Math.round((report.passed / report.total) * 100);

    const panel = document.createElement('div');
    panel.id = 'ecotrace-test-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'EcoTrace Test Results');
    panel.style.cssText = `
      position: fixed; inset: 0; z-index: 10000; background: rgba(8,12,20,0.96);
      backdrop-filter: blur(20px); overflow-y: auto; padding: 2rem;
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
    `;

    const passColor = passRate >= 90 ? '#10b981' : passRate >= 70 ? '#f59e0b' : '#ef4444';

    panel.innerHTML = `
      <div style="max-width: 900px; margin: 0 auto;">
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:2rem; flex-wrap:wrap; gap:1rem;">
          <div>
            <h1 style="font-size:1.5rem; font-weight:800; color:#f8fafc; margin:0;">🧪 EcoTrace Test Suite</h1>
            <p style="color:#94a3b8; font-size:0.85rem; margin:0.25rem 0 0;">Automated unit + integration + accessibility checks</p>
          </div>
          <div style="display:flex; align-items:center; gap:1rem;">
            <div style="text-align:center; background:rgba(255,255,255,0.05); border-radius:12px; padding:0.75rem 1.5rem; border:1px solid rgba(255,255,255,0.08);">
              <div style="font-size:2rem; font-weight:800; color:${passColor}; line-height:1;">${passRate}%</div>
              <div style="font-size:0.75rem; color:#94a3b8; margin-top:2px;">Pass Rate</div>
            </div>
            <div style="text-align:center; background:rgba(16,185,129,0.1); border-radius:12px; padding:0.75rem 1.25rem; border:1px solid rgba(16,185,129,0.2);">
              <div style="font-size:1.5rem; font-weight:800; color:#10b981; line-height:1;">${report.passed}</div>
              <div style="font-size:0.75rem; color:#94a3b8; margin-top:2px;">Passed</div>
            </div>
            <div style="text-align:center; background:rgba(239,68,68,0.1); border-radius:12px; padding:0.75rem 1.25rem; border:1px solid rgba(239,68,68,0.2);">
              <div style="font-size:1.5rem; font-weight:800; color:#ef4444; line-height:1;">${report.failed}</div>
              <div style="font-size:0.75rem; color:#94a3b8; margin-top:2px;">Failed</div>
            </div>
          </div>
        </div>

        <div style="display:flex; gap:1rem; flex-wrap:wrap; margin-bottom:2rem;">
          <button id="test-close-btn" style="padding:0.6rem 1.25rem; border-radius:10px; border:1px solid rgba(255,255,255,0.12); background:rgba(255,255,255,0.05); color:#f8fafc; cursor:pointer; font-weight:600; font-size:0.85rem;">✕ Close</button>
          <button id="test-rerun-btn" style="padding:0.6rem 1.25rem; border-radius:10px; border:1px solid rgba(16,185,129,0.4); background:rgba(16,185,129,0.1); color:#10b981; cursor:pointer; font-weight:600; font-size:0.85rem;">↻ Re-run Tests</button>
        </div>

        ${report.results.map(suite => `
          <div style="margin-bottom:1.5rem; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.07); border-radius:14px; overflow:hidden;">
            <div style="padding:1rem 1.25rem; border-bottom:1px solid rgba(255,255,255,0.06); display:flex; align-items:center; justify-content:space-between;">
              <h2 style="font-size:0.95rem; font-weight:700; color:#f8fafc; margin:0;">📦 ${suite.name}</h2>
              <span style="font-size:0.8rem; color:#94a3b8;">${suite.tests.filter(t => t.ok).length}/${suite.tests.length} passed</span>
            </div>
            <div style="padding:0.5rem 0;">
              ${suite.tests.map(t => `
                <div style="display:flex; align-items:flex-start; gap:0.75rem; padding:0.6rem 1.25rem; border-bottom:1px solid rgba(255,255,255,0.03);">
                  <span style="flex-shrink:0; margin-top:1px; font-size:1rem;">${t.ok ? '✅' : '❌'}</span>
                  <div style="flex:1; min-width:0;">
                    <span style="font-size:0.82rem; color:${t.ok ? '#94a3b8' : '#fca5a5'}; display:block;">${t.description}</span>
                    ${!t.ok && t.actual !== undefined ? `<span style="font-size:0.75rem; color:#ef4444; display:block; margin-top:2px;">Got: ${JSON.stringify(t.actual)} — Expected: ${JSON.stringify(t.expected)}</span>` : ''}
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    `;

    document.body.appendChild(panel);
    panel.querySelector('#test-close-btn').addEventListener('click', () => panel.remove());
    panel.querySelector('#test-rerun-btn').addEventListener('click', () => renderUI());

    // Keyboard: Esc to close
    const escHandler = (e) => { if (e.key === 'Escape') { panel.remove(); document.removeEventListener('keydown', escHandler); } };
    document.addEventListener('keydown', escHandler);
    panel.querySelector('#test-close-btn').focus();
  }

  // Return public API
  return { run, renderUI };
})();

// Expose globally
window.EcoTests = EcoTests;
