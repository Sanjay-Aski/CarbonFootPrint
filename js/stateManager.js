/**
 * EcoTrace State Manager with Integrity Constraints
 * Handles schema validation, cryptographic-style checksum hashing, transaction rollbacks,
 * automatic backup failovers, and change subscriptions.
 */
class StateManager {
  constructor() {
    this.subscribers = [];
    this.transactionBackup = null;
    
    // Default structures for validation
    this.schemas = {
      profile: {
        inputs: {
          carDistance: 'number',
          carType: 'string',
          transitDistance: 'number',
          flightHours: 'number',
          electricityKwh: 'number',
          electricityClean: 'string',
          heatingFuel: 'number',
          heatingType: 'string',
          dietType: 'string',
          recycleRate: 'string'
        }
      },
      planner: {
        xp: 'number',
        level: 'number',
        streak: 'number',
        lastActiveDate: 'nullable-string',
        treesPlanted: 'number',
        loggedActions: 'array',
        unlockedBadges: 'array',
        cumulativeCO2Saved: 'number'
      }
    };
  }

  /**
   * Helper function to calculate a simple string hash for integrity checks.
   * Leverages the DJB2 algorithm.
   */
  calculateHash(str) {
    let hash = 5381;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) + hash) + str.charCodeAt(i);
    }
    return (hash >>> 0).toString(16);
  }

  /**
   * Deeply validates an object matches a defined type schema.
   */
  validateSchema(obj, schema) {
    if (!obj || typeof obj !== 'object') return false;
    
    for (const key in schema) {
      const type = schema[key];
      const val = obj[key];
      
      if (typeof type === 'object') {
        if (!this.validateSchema(val, type)) return false;
      } else {
        if (type === 'number') {
          const num = Number(val);
          if (isNaN(num) || typeof val === 'boolean') return false;
        } else if (type === 'string' && typeof val !== 'string') {
          return false;
        } else if (type === 'nullable-string' && val !== null && typeof val !== 'string') {
          return false;
        } else if (type === 'array' && !Array.isArray(val)) {
          return false;
        }
      }
    }
    return true;
  }

  /**
   * Begins a transaction, saving current states to a rollback backup.
   */
  beginTransaction() {
    const currentProfile = localStorage.getItem('ecotrace_profile');
    const currentPlanner = localStorage.getItem('ecotrace_planner_state');
    
    this.transactionBackup = {
      profile: currentProfile,
      planner: currentPlanner
    };
  }

  /**
   * Commits the current state. Clears transaction backup.
   */
  commitTransaction() {
    this.transactionBackup = null;
  }

  /**
   * Rolls back the state to the pre-transaction backup if it exists.
   */
  rollbackTransaction() {
    if (!this.transactionBackup) return false;
    
    if (this.transactionBackup.profile) {
      localStorage.setItem('ecotrace_profile', this.transactionBackup.profile);
    } else {
      localStorage.removeItem('ecotrace_profile');
    }

    if (this.transactionBackup.planner) {
      localStorage.setItem('ecotrace_planner_state', this.transactionBackup.planner);
    } else {
      localStorage.removeItem('ecotrace_planner_state');
    }

    this.transactionBackup = null;
    this.notifySubscribers('rollback');
    return true;
  }

  /**
   * Loads a state key, verifying schema integrity and checksums.
   * Falls back to backup keys if corruption is detected.
   */
  loadState(key, defaultState, schemaKey) {
    const rawData = localStorage.getItem(key);
    const backupData = localStorage.getItem(key + '_backup');
    
    const tryLoad = (raw) => {
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      
      // Verify wrapper shape containing state and checksum
      if (!parsed || !parsed.state || !parsed.checksum) return null;
      
      // Verify checksum integrity
      const calculatedHash = this.calculateHash(JSON.stringify(parsed.state));
      if (calculatedHash !== parsed.checksum) {
        console.warn(`Data integrity checksum mismatch for key: ${key}`);
        return null;
      }
      
      // Verify schema type constraints
      if (schemaKey && this.schemas[schemaKey]) {
        if (!this.validateSchema(parsed.state, this.schemas[schemaKey])) {
          console.warn(`Schema validation failed for key: ${key}`);
          return null;
        }
      }
      
      return parsed.state;
    };

    // Try primary
    let loadedState = tryLoad(rawData);
    if (loadedState) return loadedState;

    // Try backup if primary failed
    if (backupData) {
      console.warn(`Primary state corrupted/missing for ${key}. Reverting to backup.`);
      loadedState = tryLoad(backupData);
      if (loadedState) {
        // Restore primary from backup
        this.saveState(key, loadedState, schemaKey);
        return loadedState;
      }
    }

    // Default fallback
    console.warn(`Failed to recover state for key: ${key}. Reinitializing to default.`);
    this.saveState(key, defaultState, schemaKey);
    return defaultState;
  }

  /**
   * Saves state with computed checksums, validates schema, and writes a backup copy.
   */
  saveState(key, state, schemaKey) {
    // Validate schema before committing to storage
    if (schemaKey && this.schemas[schemaKey]) {
      if (!this.validateSchema(state, this.schemas[schemaKey])) {
        throw new Error(`State save rejected: schema validation failed for key: ${key}`);
      }
    }

    const stateStr = JSON.stringify(state);
    const checksum = this.calculateHash(stateStr);
    const wrapper = {
      state: state,
      checksum: checksum,
      timestamp: Date.now()
    };

    const wrapperStr = JSON.stringify(wrapper);
    
    // Save primary and backup redundant copy
    localStorage.setItem(key, wrapperStr);
    localStorage.setItem(key + '_backup', wrapperStr);
    
    this.notifySubscribers(key, state);
    return true;
  }

  /**
   * Pub-Sub pattern methods
   */
  subscribe(callback) {
    this.subscribers.push(callback);
    return () => {
      this.subscribers = this.subscribers.filter(sub => sub !== callback);
    };
  }

  notifySubscribers(event, data) {
    this.subscribers.forEach(callback => {
      try {
        callback(event, data);
      } catch (e) {
        console.error("Error in subscriber callback", e);
      }
    });
  }
}

window.StateManager = new StateManager();
