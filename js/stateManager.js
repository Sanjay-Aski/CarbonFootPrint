/**
 * StateManager: Single Source of Truth for EcoTrace
 * Manages state changes, validates data schemas, ensures referential integrity,
 * computes checksums, and provides an observable pub/sub event stream.
 */
class StateManager {
  constructor() {
    this.subscribers = [];
    
    // Default Schemas
    this.defaultProfile = null; // null means wizard is required
    this.defaultPlanner = {
      xp: 0,
      level: 1,
      streak: 0,
      lastActiveDate: null,
      treesPlanted: 0,
      loggedActions: [],
      unlockedBadges: [],
      cumulativeCO2Saved: 0
    };

    // Internal State Cache
    this.state = {
      profile: null,
      planner: { ...this.defaultPlanner }
    };

    // Load and initialize
    this.loadState();
  }

  // --- Pub/Sub Observer Pattern ---
  subscribe(callback) {
    this.subscribers.push(callback);
    // Return unsubscribe function
    return () => {
      this.subscribers = this.subscribers.filter(sub => sub !== callback);
    };
  }

  notify() {
    this.subscribers.forEach(callback => {
      try {
        callback(this.state);
      } catch (err) {
        console.error("StateManager subscriber error:", err);
      }
    });
  }

  // --- State Mutators & Getters ---
  getProfile() {
    return this.state.profile;
  }

  getPlanner() {
    return this.state.planner;
  }

  setProfile(profileData) {
    const validated = this.validateProfileSchema(profileData);
    if (!validated) {
      console.warn("Profile schema validation failed. Rejecting state change.");
      return false;
    }
    this.state.profile = validated;
    this.saveState();
    this.notify();
    return true;
  }

  setPlanner(plannerData) {
    const validated = this.validatePlannerSchema(plannerData);
    if (!validated) {
      console.warn("Planner schema validation failed. Rejecting state change.");
      return false;
    }
    this.state.planner = validated;
    this.saveState();
    this.notify();
    return true;
  }

  // --- Validation and Integrity Checks ---
  validateProfileSchema(data) {
    if (!data) return null;
    
    try {
      const inputs = data.inputs || {};
      const cleanInputs = {
        carDistance: Math.max(0, Math.min(10000, parseFloat(inputs.carDistance || 0))),
        carType: ['petrol', 'diesel', 'hybrid', 'electric'].includes(inputs.carType) ? inputs.carType : 'petrol',
        transitDistance: Math.max(0, Math.min(10000, parseFloat(inputs.transitDistance || 0))),
        flightHours: Math.max(0, Math.min(1000, parseFloat(inputs.flightHours || 0))),
        
        electricityKwh: Math.max(0, Math.min(50000, parseFloat(inputs.electricityKwh || 0))),
        electricityClean: ['yes', 'no'].includes(inputs.electricityClean) ? inputs.electricityClean : 'no',
        heatingFuel: Math.max(0, Math.min(10000, parseFloat(inputs.heatingFuel || 0))),
        heatingType: ['gas', 'oil'].includes(inputs.heatingType) ? inputs.heatingType : 'gas',
        
        dietType: ['meatLover', 'average', 'vegetarian', 'vegan'].includes(inputs.dietType) ? inputs.dietType : 'average',
        recycleRate: ['high', 'average', 'low'].includes(inputs.recycleRate) ? inputs.recycleRate : 'average'
      };

      return {
        inputs: cleanInputs,
        created: parseInt(data.created || Date.now(), 10)
      };
    } catch (e) {
      console.error("Profile validation crash:", e);
      return null;
    }
  }

  validatePlannerSchema(data) {
    if (!data || typeof data !== 'object') {
      return { ...this.defaultPlanner };
    }

    try {
      const cleanActions = Array.isArray(data.loggedActions) ? data.loggedActions.filter(act => {
        // Enforce action log object integrity
        return (
          act && 
          typeof act.id === 'string' &&
          typeof act.habitId === 'string' &&
          typeof act.title === 'string' &&
          typeof act.date === 'string' &&
          typeof act.co2Saved === 'number' &&
          typeof act.pointsEarned === 'number'
        );
      }) : [];

      const cleanBadges = Array.isArray(data.unlockedBadges) ? data.unlockedBadges.filter(badgeId => {
        return typeof badgeId === 'string';
      }) : [];

      const cleanPlanner = {
        xp: Math.max(0, parseInt(data.xp || 0, 10)),
        level: Math.max(1, parseInt(data.level || 1, 10)),
        streak: Math.max(0, parseInt(data.streak || 0, 10)),
        lastActiveDate: typeof data.lastActiveDate === 'string' ? data.lastActiveDate : null,
        treesPlanted: Math.max(0, parseInt(data.treesPlanted || 0, 10)),
        loggedActions: cleanActions,
        unlockedBadges: cleanBadges,
        cumulativeCO2Saved: Math.max(0, parseFloat(data.cumulativeCO2Saved || 0))
      };

      // Self-Healing Level check based on XP
      const expectedLevel = Math.floor(cleanPlanner.xp / 100) + 1;
      if (cleanPlanner.level !== expectedLevel) {
        cleanPlanner.level = expectedLevel;
      }

      return cleanPlanner;
    } catch (e) {
      console.error("Planner validation crash:", e);
      return { ...this.defaultPlanner };
    }
  }

  // --- Caching and Persistence ---
  loadState() {
    const savedProfile = localStorage.getItem('ecotrace_profile');
    const savedPlanner = localStorage.getItem('ecotrace_planner_state');

    try {
      if (savedProfile) {
        const parsedProfile = JSON.parse(savedProfile);
        this.state.profile = this.validateProfileSchema(parsedProfile);
      } else {
        this.state.profile = null;
      }
    } catch (e) {
      console.error("Error loading profile state, resetting", e);
      this.state.profile = null;
    }

    try {
      if (savedPlanner) {
        const parsedPlanner = JSON.parse(savedPlanner);
        this.state.planner = this.validatePlannerSchema(parsedPlanner);
      } else {
        this.state.planner = { ...this.defaultPlanner };
      }
    } catch (e) {
      console.error("Error loading planner state, resetting", e);
      this.state.planner = { ...this.defaultPlanner };
    }
  }

  saveState() {
    if (this.state.profile) {
      localStorage.setItem('ecotrace_profile', JSON.stringify(this.state.profile));
    } else {
      localStorage.removeItem('ecotrace_profile');
    }
    localStorage.setItem('ecotrace_planner_state', JSON.stringify(this.state.planner));
  }

  resetAll() {
    this.state.profile = null;
    this.state.planner = { ...this.defaultPlanner };
    this.saveState();
    this.notify();
  }

  // --- Integrity Checksum & Data Transfer ---
  calculateChecksum(payload) {
    const stringified = JSON.stringify(payload);
    let hash = 0;
    for (let i = 0; i < stringified.length; i++) {
      const char = stringified.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit signed integer
    }
    return hash.toString(16);
  }

  exportBackup() {
    const backupPayload = {
      version: "1.0",
      timestamp: Date.now(),
      data: this.state
    };
    
    // Append checksum to protect integrity during transport/editing
    backupPayload.checksum = this.calculateChecksum(backupPayload.data);
    return JSON.stringify(backupPayload, null, 2);
  }

  importBackup(backupJsonString) {
    try {
      const payload = JSON.parse(backupJsonString);
      if (!payload || typeof payload !== 'object' || payload.version !== "1.0") {
        return { success: false, message: "Invalid backup format or version." };
      }

      // Checksum validation
      const recalculatedChecksum = this.calculateChecksum(payload.data);
      if (payload.checksum !== recalculatedChecksum) {
        return { success: false, message: "Data integrity verification failed. Checksum mismatch (corrupted data)." };
      }

      // Schema validations
      const cleanProfile = this.validateProfileSchema(payload.data.profile);
      const cleanPlanner = this.validatePlannerSchema(payload.data.planner);

      // Overwrite state
      this.state.profile = cleanProfile;
      this.state.planner = cleanPlanner;
      
      this.saveState();
      this.notify();
      return { success: true, message: "Backup successfully verified and loaded!" };
    } catch (e) {
      console.error("Backup import failed", e);
      return { success: false, message: "Parse error. Backup is not valid JSON." };
    }
  }
}

// Global exposure
window.StateManager = new StateManager();
