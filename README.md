# EcoTrace — Carbon Footprint Tracker & Offsetting Companion

EcoTrace is a premium, highly-interactive, and gamified single-page web application (SPA) designed to help individuals calculate, analyze, and offset their personal carbon footprint through daily green habits and virtual tree planting.

## 1. Selected Vertical
* **Vertical:** Environmental Sustainability & Individual Carbon Accounting.
* **Persona:** A citizen conscious about climate change looking for a frictionless, visual, and gamified way to track, simulate, and reduce their lifestyle footprint.

---

## 2. Approach & Architecture
EcoTrace is built using vanilla HTML5, CSS3, and ES6+ JavaScript. This guarantees a super lightweight, responsive layout with zero dependencies, fitting easily within the **10 MB limit** (~150 KB in total) while delivering a premium aesthetic.

### Premium Design Philosophy
* **Dark Mode Aesthetics:** Rich slates (`#080c14`) paired with glowing emerald green (`#10b981`) and electric blue (`#007aff`) accents.
* **Glassmorphism Layout:** Frosted glass panels (`backdrop-filter`) with glowing border transitions.
* **Custom Interactive SVG Charts:** A dynamic radial gauge, a multi-segment donut chart, and scale bars that update in real time with smooth CSS transitions—no bulky third-party chart libraries.
* **Gamification Core:** Integrates level milestones (XP), daily action logs, hot streaks, and unlocked badges to keep users motivated.

### Unified State Management & Data Integrity (`stateManager.js`)
To ensure absolute data reliability, security, and reactive views, we engineered a custom State Management system:
* **Schema Validation:** Enforces strict type, format, and boundary checks for both profile inputs and planner logs. Sane ranges are enforced (e.g. capping weekly commutes and flight times, verifying category names) to prevent NaN/corruption issues.
* **Self-Healing Mechanics:** Auto-corrects inconsistent states (such as leveling misalignment relative to total XP) on load, filling missing keys with default structures.
* **Observer Pattern (Pub/Sub):** Reactive state container. Any mutators notify subscribers automatically, letting views in `app.js` render seamlessly without manual reload code.
* **Backup Checksums:** Allows JSON exporting/importing of the entire user database. Uses a cyclic 32-bit checksum to verify the payload during imports, rejecting corrupted or tampered inputs.

---

## 3. How the Solution Works
1. **Interactive Setup Wizard:** The first time a user visits, they are guided through a 4-step wizard covering Transport, Home Energy, Food Diet, and Waste Habits. The circular gauge updates *in real time* as sliders move.
2. **Dashboard Overview:** Displays their net yearly footprint (in tonnes of CO2e), grading their status (e.g., "Eco Champion", "Carbon Consumer"). Interactive widgets let them simulate mitigation plans (e.g., "What if I commute 50% less?").
3. **Eco Habit Planner:** A checklist of daily actions (e.g., meatless meals, bike commuting, unplugging standby devices). Logging a habit immediately reduces their carbon footprint and awards XP.
4. **Virtual Forest Offsetting:** Users spend their accrued XP to plant virtual trees in their forest grid. Each tree provides simulated yearly offsets (22 kg CO2e/year), moving them closer to carbon neutrality.
5. **Persistence:** State is automatically cached and synchronized to the browser's `localStorage` for privacy and offline-first availability.

---

## 4. Carbon Calculation Math & Factors
EcoTrace uses carbon coefficients derived from the US Environmental Protection Agency (EPA), the UK Department for Environment, Food & Rural Affairs (DEFRA), and the IPCC:

### A. Transportation (Normalized to Annual Values)
* **Car Commute:** `Distance (km/week) * 52 * Fuel Coefficient`
  * *Petrol:* 0.17 kg CO2e/km
  * *Diesel:* 0.18 kg CO2e/km
  * *Hybrid:* 0.10 kg CO2e/km
  * *Electric (EV):* 0.04 kg CO2e/km (grid charging average)
* **Public Transit:** `Distance (km/week) * 52 * 0.04 kg CO2e/km`
* **Flights:** `Duration (hours/year) * 150 kg CO2e/hour`

### B. Home Energy
* **Grid Electricity:** `Electricity (kWh/month) * 12 * 0.38 kg CO2e/kWh` (US grid average). Renewable tariffs are calculated at `0.02 kg CO2e/kWh` (infrastructure overhead).
* **Heating Fuel:** `Fuel (Liters/month) * 12 * Coefficient`
  * *Heating Oil/LPG:* 2.50 kg CO2e/Liter
  * *Natural Gas:* 0.20 kg CO2e/kWh equivalent

### C. Diet
Annual agricultural carbon costs:
* **Meat Lover:** 2,500 kg CO2e/year
* **Average/Mixed:** 1,700 kg CO2e/year
* **Vegetarian:** 1,100 kg CO2e/year
* **Vegan:** 750 kg CO2e/year

### D. Waste & Consumption
* **High Waste:** 1,400 kg CO2e/year (rarely recycle, high new goods volume)
* **Average Waste:** 850 kg CO2e/year (some recycling/moderation)
* **Low Waste:** 350 kg CO2e/year (active recycler, minimalist/zero-waste profile)

### E. Offsetting Coefficients
* **Hardwood Tree Absorption:** A standard adult tree absorbs roughly **22 kg (48 lbs)** of CO2 per year. Planted virtual trees multiply by this coefficient to reduce the user's net carbon score.

---

## 5. Key Assumptions Made
* **Averages & baselines:** Global average carbon footprint baseline is set at `4,700 kg (4.7t) / year`. US baseline is `15.5t / year` and EU is `6.4t / year` for scale.
* **Habit calculations:** Habit logging savings are averaged across a rolling 7-day period to compute an annual savings equivalent.
* **EV Grid Emissions:** EV charging emissions assume charging is done on standard grid systems (not 100% solar).
