document.addEventListener('DOMContentLoaded', () => {
  // Global App State
  let profile = null;
  let currentStep = 1;
  const totalSteps = 4;

  // Simulation adjustments (temporary offsets based on dashboard simulator)
  const simulationOffsets = {
    carDistanceRed: 0,
    transitUpgrade: false,
    dietShift: 'no_change',
    solarInstall: false
  };

  // 1. Navigation Logic
  function initNavigation() {
    const navButtons = document.querySelectorAll('.nav-item button');
    navButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const viewId = btn.getAttribute('data-view');
        switchView(viewId);
      });
    });

    // Logo click goes back to Dashboard if setup is complete
    const logo = document.querySelector('.logo-container');
    if (logo) {
      logo.addEventListener('click', () => {
        if (profile) switchView('dashboard');
      });
    }
  }

  function switchView(viewId) {
    // If setup not complete, force wizard view
    if (!profile && viewId !== 'wizard') {
      switchView('wizard');
      return;
    }

    // Toggle active classes on sections
    const sections = document.querySelectorAll('.view-section');
    sections.forEach(sec => {
      sec.classList.remove('active');
      if (sec.id === `${viewId}-view`) {
        sec.classList.add('active');
      }
    });

    // Toggle active sidebar states + update aria-current
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
      item.classList.remove('active');
      const btn = item.querySelector('button');
      if (btn) {
        if (btn.getAttribute('data-view') === viewId) {
          item.classList.add('active');
          btn.setAttribute('aria-current', 'page');
        } else {
          btn.removeAttribute('aria-current');
        }
      }
    });

    // Trigger update actions for specifically loaded views
    if (viewId === 'dashboard') {
      updateDashboard();
    } else if (viewId === 'planner') {
      updatePlannerTab();
    } else if (viewId === 'offset') {
      updateOffsetTab();
    }
  }

  // 2. Wizard Onboarding Logic
  function initWizard() {
    const wizardForm = document.getElementById('wizard-form');
    if (!wizardForm) return;

    // Next/Prev Buttons
    const nextBtn = document.getElementById('wizard-next-btn');
    const prevBtn = document.getElementById('wizard-prev-btn');

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (currentStep < totalSteps) {
          currentStep++;
          updateWizardStep();
        } else {
          saveWizardData();
        }
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (currentStep > 1) {
          currentStep--;
          updateWizardStep();
        }
      });
    }

    // Add event listeners on all wizard inputs for live-updating gauge
    const wizardInputs = wizardForm.querySelectorAll('input, select, .option-card');
    wizardInputs.forEach(input => {
      if (input.tagName === 'INPUT' || input.tagName === 'SELECT') {
        input.addEventListener('input', updateWizardLiveGauge);
      }
    });

    // Wire up option cards in wizard (diet, recycle options)
    const dietCards = document.querySelectorAll('.option-card[data-diet]');
    dietCards.forEach(card => {
      card.addEventListener('click', () => {
        dietCards.forEach(c => {
          c.classList.remove('selected');
          c.setAttribute('aria-checked', 'false');
        });
        card.classList.add('selected');
        card.setAttribute('aria-checked', 'true');
        document.getElementById('dietType').value = card.getAttribute('data-diet');
        updateWizardLiveGauge();
      });
      // Keyboard: Space/Enter to select
      card.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          card.click();
        }
      });
    });

    const recycleCards = document.querySelectorAll('.option-card[data-recycle]');
    recycleCards.forEach(card => {
      card.addEventListener('click', () => {
        recycleCards.forEach(c => {
          c.classList.remove('selected');
          c.setAttribute('aria-checked', 'false');
        });
        card.classList.add('selected');
        card.setAttribute('aria-checked', 'true');
        document.getElementById('recycleRate').value = card.getAttribute('data-recycle');
        updateWizardLiveGauge();
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          card.click();
        }
      });
    });

    updateWizardStep();
    updateWizardLiveGauge();
  }

  function updateWizardStep() {
    // Hide all steps
    const steps = document.querySelectorAll('.wizard-step-content');
    steps.forEach(step => step.classList.remove('active'));

    // Show current step
    const activeStep = document.getElementById(`wizard-step-${currentStep}`);
    if (activeStep) activeStep.classList.add('active');

    // Update dots
    const dots = document.querySelectorAll('.wizard-step-dot');
    dots.forEach((dot, index) => {
      dot.classList.remove('active', 'completed');
      if (index + 1 === currentStep) {
        dot.classList.add('active');
      } else if (index + 1 < currentStep) {
        dot.classList.add('completed');
      }
    });

    // Toggle navigation buttons label
    const prevBtn = document.getElementById('wizard-prev-btn');
    const nextBtn = document.getElementById('wizard-next-btn');

    if (prevBtn) {
      prevBtn.style.display = currentStep === 1 ? 'none' : 'block';
    }

    if (nextBtn) {
      nextBtn.textContent = currentStep === totalSteps ? 'Get Started' : 'Next Step';
    }
  }

  function getWizardFormData() {
    return {
      carDistance: document.getElementById('carDistance').value,
      carType: document.getElementById('carType').value,
      transitDistance: document.getElementById('transitDistance').value,
      flightHours: document.getElementById('flightHours').value,

      electricityKwh: document.getElementById('electricityKwh').value,
      electricityClean: document.getElementById('electricityClean').value,
      heatingFuel: document.getElementById('heatingFuel').value,
      heatingType: document.getElementById('heatingType').value,

      dietType: document.getElementById('dietType').value,
      recycleRate: document.getElementById('recycleRate').value
    };
  }

  function updateWizardLiveGauge() {
    const data = getWizardFormData();
    const emissionsBreakdown = window.CarbonCalculator.calculateCarbon(data);
    const totalEmissions = emissionsBreakdown.total;

    // Update live gauge value text
    const liveGaugeVal = document.getElementById('wizard-live-value');
    if (liveGaugeVal) {
      liveGaugeVal.textContent = (totalEmissions / 1000).toFixed(1);
    }

    // Update SVG progress circle
    // Maximum comparison boundary is 15,000 kg (15t)
    window.Charts.updateRadialGauge('wizard-gauge-fill-arc', totalEmissions, 15000);

    // Live comparison explanation text
    const comparisonText = document.getElementById('wizard-comparison-text');
    if (comparisonText) {
      const globalAvg = window.CarbonCalculator.Baselines.global;
      const differencePercent = Math.abs(((totalEmissions - globalAvg) / globalAvg) * 100).toFixed(0);

      if (totalEmissions <= globalAvg) {
        comparisonText.innerHTML = `<span class="live-comparison-text better">${differencePercent}% lower</span> than global average.`;
      } else {
        comparisonText.innerHTML = `<span class="live-comparison-text worse">${differencePercent}% higher</span> than global average.`;
      }
    }

    // Dynamically update individual slider badge numbers in UI
    updateSliderLabel('carDistance', 'km/week');
    updateSliderLabel('transitDistance', 'km/week');
    updateSliderLabel('flightHours', 'hours/year');
    updateSliderLabel('electricityKwh', 'kWh/month');
    updateSliderLabel('heatingFuel', 'Liters/month');
  }

  function updateSliderLabel(id, unit) {
    const input = document.getElementById(id);
    const badge = document.getElementById(`${id}-val`);
    if (input && badge) {
      badge.textContent = `${input.value} ${unit}`;
      // Update ARIA attributes for screen readers
      input.setAttribute('aria-valuenow', input.value);
      input.setAttribute('aria-valuetext', `${input.value} ${unit}`);
    }
  }

  function saveWizardData() {
    const data = getWizardFormData();
    const newProfile = {
      inputs: data,
      created: Date.now()
    };

    window.StateManager.setProfile(newProfile);
    switchView('dashboard');
  }

  // 3. Dashboard View Logic
  function updateDashboard() {
    if (!profile) return;

    // Calculate baseline carbon
    const baseline = window.CarbonCalculator.calculateCarbon(profile.inputs);

    // Current actual emissions (Baseline - savings from planner logged habits)
    // Save habit planner savings. A logged action saves co2 daily.
    // Calculate cumulative CO2 savings from all logs.
    const co2SavedDailyAverage = calculateDailyCo2Saved();

    // Net Current footprint: yearly footprint - (daily saving * 365)
    // We deduct savings in real time to show progress!
    const savedAnnualTotal = Math.round(co2SavedDailyAverage * 365);
    const currentTotal = Math.max(0, baseline.total - savedAnnualTotal);

    // Target emissions (Simulator updates this)
    updateSimulatorTarget(baseline, currentTotal);

    // Update Dashboard gauge details
    const totalToneVal = document.getElementById('dash-total-tonnes');
    if (totalToneVal) {
      totalToneVal.textContent = (currentTotal / 1000).toFixed(1);
    }

    window.Charts.updateRadialGauge('dash-gauge-fill-arc', currentTotal, 15000);

    const rating = window.CarbonCalculator.getCarbonGrade(currentTotal);
    const gradeTitle = document.getElementById('dash-grade-title');
    const gradeDesc = document.getElementById('dash-grade-description');

    if (gradeTitle) {
      gradeTitle.textContent = rating.title;
      gradeTitle.style.color = rating.color;
    }
    if (gradeDesc) {
      gradeDesc.textContent = rating.description;
    }

    // Category progress bars
    const categories = ['transport', 'energy', 'food', 'waste'];
    const maxVal = Math.max(baseline.transport, baseline.energy, baseline.food, baseline.waste, 1);

    categories.forEach(cat => {
      const barFill = document.getElementById(`dash-bar-${cat}`);
      const valText = document.getElementById(`dash-val-${cat}`);
      if (barFill && valText) {
        const percentOfMax = (baseline[cat] / maxVal) * 100;
        barFill.style.width = `${percentOfMax}%`;
        valText.textContent = `${(baseline[cat] / 1000).toFixed(2)} t CO₂e`;
      }
    });

    // Donut Chart Category breakdown
    window.Charts.drawDonutChart('dash-donut-container', baseline);

    // Update comparison graph (Baseline, Current, Target)
    // Target is dynamically calculated based on simulation sliders
  }

  function calculateDailyCo2Saved() {
    const actions = window.EcoPlanner.state.loggedActions;
    if (actions.length === 0) return 0;

    // Sum CO2 savings in last 7 days to get average daily savings
    const today = new Date();
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(today.getDate() - 7);

    let savings = 0;
    actions.forEach(act => {
      const actDate = new Date(act.date);
      if (actDate >= sevenDaysAgo) {
        savings += act.co2Saved;
      }
    });

    // Average savings per day (capped over 7 days, or items length)
    return savings / 7;
  }

  function initDashboardSimulator() {
    const carSim = document.getElementById('sim-car-slider');
    const solarSim = document.getElementById('sim-solar-toggle');
    const dietSim = document.getElementById('sim-diet-select');
    const wasteSim = document.getElementById('sim-waste-toggle');

    if (carSim) {
      carSim.addEventListener('input', () => {
        simulationOffsets.carDistanceRed = parseFloat(carSim.value);
        document.getElementById('sim-car-val').textContent = `${carSim.value}%`;
        updateDashboard();
      });
    }

    if (solarSim) {
      solarSim.addEventListener('click', () => {
        solarSim.classList.toggle('selected');
        simulationOffsets.solarInstall = solarSim.classList.contains('selected');
        solarSim.querySelector('span').textContent = simulationOffsets.solarInstall ? "Active" : "Disabled";
        updateDashboard();
      });
    }

    if (dietSim) {
      dietSim.addEventListener('change', () => {
        simulationOffsets.dietShift = dietSim.value;
        updateDashboard();
      });
    }

    if (wasteSim) {
      wasteSim.addEventListener('click', () => {
        wasteSim.classList.toggle('selected');
        simulationOffsets.wasteInstall = wasteSim.classList.contains('selected');
        wasteSim.querySelector('span').textContent = simulationOffsets.wasteInstall ? "Zero Waste Plan" : "Standard Plan";
        updateDashboard();
      });
    }
  }

  function updateSimulatorTarget(baseline, currentTotal) {
    // Start with current profile data inputs
    const simulatedInputs = { ...profile.inputs };

    // 1. Car reduction slider percent
    const reductionFactor = (100 - simulationOffsets.carDistanceRed) / 100;
    simulatedInputs.carDistance = parseFloat(profile.inputs.carDistance || 0) * reductionFactor;

    // 2. Solar panels switch
    if (simulationOffsets.solarInstall) {
      simulatedInputs.electricityClean = 'yes';
    }

    // 3. Diet type shift
    if (simulationOffsets.dietShift !== 'no_change') {
      simulatedInputs.dietType = simulationOffsets.dietShift;
    }

    // 4. Waste shift
    if (simulationOffsets.wasteInstall) {
      simulatedInputs.recycleRate = 'low'; // Low waste category in calculations
    }

    // Recompute
    const simulatedBreakdown = window.CarbonCalculator.calculateCarbon(simulatedInputs);

    // Update comparison graph
    window.Charts.updateComparisonBars(baseline.total, currentTotal, simulatedBreakdown.total);

    // Calculate total simulated reduction in tonnes
    const targetReductionKg = Math.max(0, currentTotal - simulatedBreakdown.total);
    const targetBadge = document.getElementById('sim-impact-reduction');
    if (targetBadge) {
      targetBadge.textContent = `-${(targetReductionKg / 1000).toFixed(2)} t CO₂e Target Savings`;
    }
  }

  // 4. Gamified Habits Tracker Tab
  function updatePlannerTab() {
    // 1. Points, level, streak stats
    const xpVal = document.getElementById('planner-xp-val');
    const levelVal = document.getElementById('planner-level-val');
    const streakVal = document.getElementById('planner-streak-val');

    const xpProgress = document.getElementById('planner-level-progress');

    const plannerState = window.EcoPlanner.state;

    if (xpVal) xpVal.textContent = plannerState.xp;
    if (levelVal) levelVal.textContent = plannerState.level;
    if (streakVal) streakVal.textContent = `${plannerState.streak} Days`;

    // Progress inside current level. Level boundary is 100 XP per level.
    if (xpProgress) {
      const currentLevelXP = plannerState.xp % 100;
      xpProgress.style.width = `${currentLevelXP}%`;
    }

    // 2. Render Habits list
    const habitContainer = document.getElementById('planner-habit-list');
    if (habitContainer) {
      habitContainer.innerHTML = '';

      Object.keys(window.EcoHabits).forEach(key => {
        const habit = window.EcoHabits[key];

        const card = document.createElement('div');
        card.className = 'habit-item-card';
        card.innerHTML = `
          <div class="habit-info-wrapper">
            <div class="habit-category-indicator">
              ${window.Icons[habit.icon] || ''}
            </div>
            <div class="habit-text-block">
              <span class="habit-title">${habit.title}</span>
              <span class="habit-impact-label">-${habit.co2} kg CO₂ • +${habit.points} XP</span>
            </div>
          </div>
          <button class="btn btn-primary habit-log-btn" data-habit="${habit.id}">Log</button>
        `;

        // Add log click event
        card.querySelector('.habit-log-btn').addEventListener('click', () => {
          logPlannerHabit(habit.id);
        });

        habitContainer.appendChild(card);
      });
    }

    // 3. Render Log history
    updateLogHistory();

    // 4. Badges status
    updateBadgesShowcase();
  }

  function logPlannerHabit(habitId) {
    const action = window.EcoPlanner.logAction(habitId);
    if (action) {
      // Trigger animations / sounds or notification toast
      showNotificationToast(`Logged "${action.title}"! Earned +${action.pointsEarned} XP.`);
      updatePlannerTab();
    }
  }

  function updateLogHistory() {
    const historyContainer = document.getElementById('planner-history-list');
    if (!historyContainer) return;

    const actions = window.EcoPlanner.state.loggedActions;
    if (actions.length === 0) {
      historyContainer.innerHTML = `<div class="forest-empty-msg">No actions logged today yet. Start logging above!</div>`;
      return;
    }

    historyContainer.innerHTML = '';
    // Show only last 10 actions to avoid heavy DOM
    actions.slice(0, 10).forEach(act => {
      const row = document.createElement('div');
      row.className = 'logged-item';
      row.innerHTML = `
        <div class="logged-details">
          <span class="logged-title">${act.title}</span>
          <span class="logged-meta">${act.date} • saved ${act.co2Saved} kg CO₂</span>
        </div>
        <button class="logged-delete-btn" data-action="${act.id}">
          ${window.Icons.trash}
        </button>
      `;

      row.querySelector('.logged-delete-btn').addEventListener('click', () => {
        if (window.EcoPlanner.deleteAction(act.id)) {
          showNotificationToast("Log entry removed.");
          updatePlannerTab();
        }
      });

      historyContainer.appendChild(row);
    });
  }

  function updateBadgesShowcase() {
    const container = document.getElementById('planner-badges-showcase');
    if (!container) return;

    container.innerHTML = '';
    const plannerState = window.EcoPlanner.state;

    Object.keys(window.EcoBadges).forEach(key => {
      const badge = window.EcoBadges[key];
      const isUnlocked = plannerState.unlockedBadges.includes(badge.id);

      const card = document.createElement('div');
      card.className = `badge-item-card ${isUnlocked ? 'unlocked' : ''}`;
      card.innerHTML = `
        <div class="badge-icon-box">
          ${window.Icons[badge.icon] || ''}
        </div>
        <span class="badge-label-title">${badge.title}</span>
        <span class="badge-description">${badge.desc}</span>
      `;
      container.appendChild(card);
    });
  }

  // 5. Offsetting / Forest Tab
  function updateOffsetTab() {
    const plannerState = window.EcoPlanner.state;
    const baseline = window.CarbonCalculator.calculateCarbon(profile.inputs);

    // Yearly offset = trees planted * 22kg/year
    const annualEmissions = baseline.total;
    const offsetCapacity = plannerState.treesPlanted * 22;
    const netEmissions = Math.max(0, annualEmissions - offsetCapacity);

    // Update Offset labels
    const offsetVal = document.getElementById('offset-capacity-val');
    const netVal = document.getElementById('offset-net-val');
    const treeCountLabel = document.getElementById('offset-trees-count');

    if (offsetVal) offsetVal.textContent = `${(offsetCapacity / 1000).toFixed(2)} t CO₂ / yr`;
    if (netVal) netVal.textContent = `${(netEmissions / 1000).toFixed(2)} t CO₂ / yr`;
    if (treeCountLabel) treeCountLabel.textContent = `${plannerState.treesPlanted} Trees`;

    // Calculate how many trees are recommended to completely neutralize emissions
    const treesNeeded = Math.ceil(annualEmissions / 22);
    const recommendationText = document.getElementById('offset-recommendation');
    if (recommendationText) {
      if (netEmissions === 0) {
        recommendationText.textContent = "Congratulations! Your virtual forest completely offsets your carbon footprint!";
        recommendationText.style.color = "var(--primary-color-light)";
      } else {
        const treesLeft = treesNeeded - plannerState.treesPlanted;
        recommendationText.textContent = `You need to plant ${treesLeft} more trees to become fully carbon neutral.`;
        recommendationText.style.color = "var(--text-muted)";
      }
    }

    // Render tree grid
    renderForestGrid();

    // Setup plant tree button
    const plantBtn = document.getElementById('offset-plant-btn');
    if (plantBtn) {
      // Show points cost
      plantBtn.innerHTML = `Plant Virtual Tree <span class="badge badge-success" style="margin-left: 0.5rem; text-transform: none;">Cost: 50 XP</span>`;

      // Remove old listener to avoid multi-binds
      const newPlantBtn = plantBtn.cloneNode(true);
      plantBtn.parentNode.replaceChild(newPlantBtn, plantBtn);

      newPlantBtn.addEventListener('click', () => {
        const result = window.EcoPlanner.plantTree();
        if (result.success) {
          showNotificationToast("Successfully planted a tree! Offset increased.");
          updateOffsetTab();
        } else {
          showNotificationToast(result.message, true);
        }
      });
    }
  }

  function renderForestGrid() {
    const grid = document.getElementById('offset-forest-grid');
    if (!grid) return;

    const count = window.EcoPlanner.state.treesPlanted;
    if (count === 0) {
      grid.innerHTML = `<div class="forest-empty-msg">Your forest is empty. Plant trees using your eco points!</div>`;
      return;
    }

    grid.innerHTML = '';
    for (let i = 0; i < count; i++) {
      const tree = document.createElement('div');
      tree.className = 'forest-tree';
      tree.innerHTML = window.Icons.tree;
      grid.appendChild(tree);
    }
  }

  // 6. Settings Logic
  function initSettingsTab() {
    const resetBtn = document.getElementById('settings-reset-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (confirm("Are you sure you want to reset all profile data, habits progress, and virtual trees? This cannot be undone.")) {
          window.StateManager.resetAll();
          location.reload();
        }
      });
    }

    // Test Runner
    const runTestsBtn = document.getElementById('settings-run-tests-btn');
    if (runTestsBtn) {
      runTestsBtn.addEventListener('click', () => {
        if (window.EcoTests) {
          window.EcoTests.renderUI();
        } else {
          showNotificationToast('Test suite not loaded.', true);
        }
      });
    }

    // Data Backup / Restore Integration
    const exportBtn = document.getElementById('settings-export-btn');
    const importBtn = document.getElementById('settings-import-btn');
    const backupArea = document.getElementById('settings-backup-area');
    const importConfirm = document.getElementById('settings-import-confirm');

    if (exportBtn && backupArea) {
      exportBtn.addEventListener('click', () => {
        const payload = window.StateManager.exportBackup();
        backupArea.value = payload;
        backupArea.style.display = 'block';
        importConfirm.style.display = 'none';
        backupArea.select();
        showNotificationToast("Data backup copy ready in textarea.");
      });
    }

    if (importBtn && backupArea && importConfirm) {
      importBtn.addEventListener('click', () => {
        backupArea.value = '';
        backupArea.style.display = 'block';
        backupArea.placeholder = 'Paste JSON backup payload here...';
        importConfirm.style.display = 'block';
      });

      importConfirm.addEventListener('click', () => {
        const text = backupArea.value.trim();
        if (!text) {
          showNotificationToast("Please paste a backup string first.", true);
          return;
        }

        const res = window.StateManager.importBackup(text);
        if (res.success) {
          showNotificationToast(res.message);
          backupArea.style.display = 'none';
          importConfirm.style.display = 'none';
          setTimeout(() => location.reload(), 1500);
        } else {
          showNotificationToast(res.message, true);
        }
      });
    }
  }

  // 7. Notification Toast System
  function showNotificationToast(message, isWarning = false) {
    const oldToast = document.querySelector('.ecotrace-toast');
    if (oldToast) oldToast.remove();

    // Announce to screen readers via ARIA live region
    const liveRegion = document.getElementById('aria-live-region');
    if (liveRegion) {
      liveRegion.textContent = '';
      setTimeout(() => { liveRegion.textContent = message; }, 50);
    }

    const toast = document.createElement('div');
    toast.className = 'ecotrace-toast glass-card';
    toast.setAttribute('role', isWarning ? 'alert' : 'status');
    toast.setAttribute('aria-live', isWarning ? 'assertive' : 'polite');
    toast.style.position = 'fixed';
    toast.style.bottom = '20px';
    toast.style.right = '20px';
    toast.style.zIndex = '1000';
    toast.style.padding = '1rem 1.5rem';
    toast.style.borderRadius = 'var(--radius-md)';
    toast.style.borderLeft = `5px solid ${isWarning ? 'var(--color-danger)' : 'var(--primary-color)'}`;
    toast.style.boxShadow = '0 10px 30px rgba(0,0,0,0.5)';
    toast.style.animation = 'slideUp 0.3s ease forwards';
    toast.style.display = 'flex';
    toast.style.alignItems = 'center';
    toast.style.gap = '0.75rem';

    const icon = isWarning ? window.Icons.fire : window.Icons.leaf;
    toast.innerHTML = `
      <div style="width: 20px; height: 20px; stroke: ${isWarning ? 'var(--color-danger)' : 'var(--primary-color)'}; stroke-width: 2; fill: none;" aria-hidden="true">
        ${icon}
      </div>
      <span style="font-size: var(--font-size-sm); font-weight: 600; color: var(--text-main);">${message}</span>
    `;

    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.animation = 'fadeIn 0.3s ease reverse forwards';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  // Initialize Application flow
  function initApp() {
    initNavigation();
    initWizard();
    initDashboardSimulator();
    initSettingsTab();

    // Subscribe to StateManager for reactive validation & rendering
    window.StateManager.subscribe((state) => {
      profile = state.profile;

      // Update sidebar metadata
      const levelLabel = document.querySelector('.sidebar-footer .footer-tag');
      if (levelLabel) {
        levelLabel.textContent = `LEVEL ${state.planner.level}`;
      }

      const sidebar = document.querySelector('.sidebar');
      if (profile) {
        if (sidebar) sidebar.style.pointerEvents = 'auto';

        // Re-render only active layouts
        const activeSection = document.querySelector('.view-section.active');
        if (activeSection) {
          const activeViewId = activeSection.id.replace('-view', '');
          if (activeViewId === 'dashboard') {
            updateDashboard();
          } else if (activeViewId === 'planner') {
            updatePlannerTab();
          } else if (activeViewId === 'offset') {
            updateOffsetTab();
          }
        }
      } else {
        if (sidebar) sidebar.style.pointerEvents = 'none';
        switchView('wizard');
      }
    });

    // Run initial trigger
    const initialProfile = window.StateManager.getProfile();
    if (initialProfile) {
      profile = initialProfile;
      switchView('dashboard');
    } else {
      switchView('wizard');
    }
  }

  initApp();
});
