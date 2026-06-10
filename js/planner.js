const EcoHabits = {
  unplug_standby: { id: 'unplug_standby', title: 'Unplugged standby power', points: 15, co2: 0.5, category: 'energy', icon: 'bolt' },
  bike_walk: { id: 'bike_walk', title: 'Commuted by bike/walk', points: 40, co2: 3.2, category: 'transport', icon: 'car' },
  meatless_meal: { id: 'meatless_meal', title: 'Had a plant-based meal', points: 25, co2: 1.8, category: 'food', icon: 'food' },
  public_transit: { id: 'public_transit', title: 'Used public transit', points: 30, co2: 2.5, category: 'transport', icon: 'car' },
  cold_wash: { id: 'cold_wash', title: 'Cold water laundry wash', points: 15, co2: 0.4, category: 'energy', icon: 'bolt' },
  short_shower: { id: 'short_shower', title: 'Shorter shower (<5 min)', points: 20, co2: 0.6, category: 'energy', icon: 'bolt' },
  reusable_bag: { id: 'reusable_bag', title: 'Avoided single-use plastics', points: 10, co2: 0.3, category: 'waste', icon: 'recycle' }
};

const Badges = {
  eco_rookie: { id: 'eco_rookie', title: 'Eco Rookie', desc: 'Log your first daily action.', icon: 'star' },
  green_streak: { id: 'green_streak', title: 'Green Streak', desc: 'Maintain a 3-day action streak.', icon: 'fire' },
  carbon_cutter: { id: 'carbon_cutter', title: 'Carbon Cutter', desc: 'Save 20kg of carbon emissions.', icon: 'leaf' },
  forest_planter: { id: 'forest_planter', title: 'Forest Planter', desc: 'Plant your first virtual tree.', icon: 'tree' },
  eco_warrior: { id: 'eco_warrior', title: 'Eco Warrior', desc: 'Earn 300 XP (Level 3 reached).', icon: 'trophy' }
};

class EcoPlanner {
  constructor() {
    this.state = {
      xp: 0,
      level: 1,
      streak: 0,
      lastActiveDate: null,
      treesPlanted: 0,
      loggedActions: [], // { id, habitId, date, co2Saved, pointsEarned }
      unlockedBadges: [],
      cumulativeCO2Saved: 0
    };
    this.loadState();
  }

  loadState() {
    const defaultState = {
      xp: 0,
      level: 1,
      streak: 0,
      lastActiveDate: null,
      treesPlanted: 0,
      loggedActions: [],
      unlockedBadges: [],
      cumulativeCO2Saved: 0
    };
    this.state = window.StateManager.loadState('ecotrace_planner_state', defaultState, 'planner');
  }

  saveState() {
    try {
      window.StateManager.saveState('ecotrace_planner_state', this.state, 'planner');
    } catch (e) {
      console.error("StateManager rejected save action:", e);
    }
  }

  logAction(habitId) {
    const habit = EcoHabits[habitId];
    if (!habit) return null;

    window.StateManager.beginTransaction();
    try {
      const todayStr = new Date().toDateString();
      
      // Create new action log entry
      const action = {
        id: 'act_' + Date.now() + Math.random().toString(36).substr(2, 5),
        habitId: habitId,
        title: habit.title,
        date: todayStr,
        co2Saved: habit.co2,
        pointsEarned: habit.points
      };

      this.state.loggedActions.unshift(action);
      this.state.xp += habit.points;
      this.state.cumulativeCO2Saved += habit.co2;

      // Check level progression (every 100 XP is a level)
      const newLevel = Math.floor(this.state.xp / 100) + 1;
      if (newLevel > this.state.level) {
        this.state.level = newLevel;
      }

      // Check Streaks
      this.updateStreaks();

      // Check Badges Unlocked
      this.checkBadges();

      this.saveState();
      window.StateManager.commitTransaction();
      return action;
    } catch (e) {
      window.StateManager.rollbackTransaction();
      console.error("Failed to commit logAction transaction:", e);
      this.loadState(); // Reload correct state
      return null;
    }
  }

  deleteAction(actionId) {
    const index = this.state.loggedActions.findIndex(act => act.id === actionId);
    if (index === -1) return false;

    window.StateManager.beginTransaction();
    try {
      const action = this.state.loggedActions[index];
      this.state.xp = Math.max(0, this.state.xp - action.pointsEarned);
      this.state.cumulativeCO2Saved = Math.max(0, this.state.cumulativeCO2Saved - action.co2Saved);
      
      // Recalculate level
      this.state.level = Math.floor(this.state.xp / 100) + 1;

      this.state.loggedActions.splice(index, 1);
      this.saveState();
      window.StateManager.commitTransaction();
      return true;
    } catch (e) {
      window.StateManager.rollbackTransaction();
      console.error("Failed to commit deleteAction transaction:", e);
      this.loadState();
      return false;
    }
  }

  updateStreaks() {
    const todayStr = new Date().toDateString();
    
    if (!this.state.lastActiveDate) {
      this.state.streak = 1;
    } else {
      const lastDate = new Date(this.state.lastActiveDate);
      const today = new Date(todayStr);
      const diffTime = Math.abs(today - lastDate);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays === 1) {
        // Consecutive day
        this.state.streak += 1;
      } else if (diffDays > 1) {
        // Streak broken
        this.state.streak = 1;
      }
      // If diffDays === 0, keep same streak (logged multiple habits in one day)
    }
    
    this.state.lastActiveDate = todayStr;
  }

  plantTree() {
    const treeCost = 50;
    if (this.state.xp < treeCost) {
      return { success: false, message: "Not enough XP! Earn 50 XP to plant a tree." };
    }

    window.StateManager.beginTransaction();
    try {
      this.state.xp -= treeCost;
      this.state.treesPlanted += 1;

      // Trigger level adjustment if XP dropped below boundary
      this.state.level = Math.floor(this.state.xp / 100) + 1;

      this.checkBadges();
      this.saveState();
      window.StateManager.commitTransaction();
      return { success: true, message: "Tree successfully planted!" };
    } catch (e) {
      window.StateManager.rollbackTransaction();
      console.error("Failed to commit plantTree transaction:", e);
      this.loadState();
      return { success: false, message: "Failed to plant tree due to state integrity error." };
    }
  }

  checkBadges() {
    const newlyUnlocked = [];

    // Badge 1: Eco Rookie
    if (this.state.loggedActions.length >= 1 && !this.state.unlockedBadges.includes('eco_rookie')) {
      newlyUnlocked.push('eco_rookie');
    }

    // Badge 2: Green Streak
    if (this.state.streak >= 3 && !this.state.unlockedBadges.includes('green_streak')) {
      newlyUnlocked.push('green_streak');
    }

    // Badge 3: Carbon Cutter
    if (this.state.cumulativeCO2Saved >= 20 && !this.state.unlockedBadges.includes('carbon_cutter')) {
      newlyUnlocked.push('carbon_cutter');
    }

    // Badge 4: Forest Planter
    if (this.state.treesPlanted >= 1 && !this.state.unlockedBadges.includes('forest_planter')) {
      newlyUnlocked.push('forest_planter');
    }

    // Badge 5: Eco Warrior
    if (this.state.level >= 3 && !this.state.unlockedBadges.includes('eco_warrior')) {
      newlyUnlocked.push('eco_warrior');
    }

    if (newlyUnlocked.length > 0) {
      this.state.unlockedBadges = [...this.state.unlockedBadges, ...newlyUnlocked];
      return newlyUnlocked;
    }
    return [];
  }

  getAnnualOffset() {
    // A single tree offsets ~22 kg of CO2 per year
    return this.state.treesPlanted * 22;
  }
}

window.EcoPlanner = new EcoPlanner();
window.EcoHabits = EcoHabits;
window.EcoBadges = Badges;
