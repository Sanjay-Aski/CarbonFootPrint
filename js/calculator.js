const CarbonFactors = {
  // Transport factors in kg CO2e per km/hour
  transport: {
    carPetrol: 0.17,
    carDiesel: 0.18,
    carHybrid: 0.10,
    carElectric: 0.04,
    publicTransit: 0.04, // Bus/train average
    flightHour: 150      // Average hourly airline footprint per passenger
  },
  
  // Home energy factors in kg CO2e per kWh/Unit
  energy: {
    electricity: 0.38,  // Grid average
    naturalGas: 0.20,   // Per kWh of gas
    heatingOil: 2.50,   // Per Liter
    greenElectricity: 0.02 // Tiny amount for solar/wind grid overhead
  },
  
  // Diet factors in kg CO2e per year
  diet: {
    meatLover: 2500,
    average: 1700,
    vegetarian: 1100,
    vegan: 750
  },
  
  // Waste/Consumption factors in kg CO2e per year
  waste: {
    high: 1400,
    average: 850,
    low: 350
  }
};

const Baselines = {
  global: 4700,
  us: 15500,
  eu: 6400,
  india: 1900
};

/**
 * Calculates carbon emissions based on user inputs.
 * Inputs are normalized to annual values.
 * Returns emissions breakdown in kg CO2e / year.
 */
function calculateCarbon(inputs) {
  const breakdown = {
    transport: 0,
    energy: 0,
    food: 0,
    waste: 0,
    total: 0
  };

  // 1. Transportation
  const carKm = parseFloat(inputs.carDistance || 0); // weekly
  const carType = inputs.carType || 'petrol';
  const transitKm = parseFloat(inputs.transitDistance || 0); // weekly
  const flightHours = parseFloat(inputs.flightHours || 0); // annual

  let carFactor = CarbonFactors.transport.carPetrol;
  if (carType === 'diesel') carFactor = CarbonFactors.transport.carDiesel;
  if (carType === 'hybrid') carFactor = CarbonFactors.transport.carHybrid;
  if (carType === 'electric') carFactor = CarbonFactors.transport.carElectric;

  breakdown.transport = Math.round(
    (carKm * 52 * carFactor) + 
    (transitKm * 52 * CarbonFactors.transport.publicTransit) + 
    (flightHours * CarbonFactors.transport.flightHour)
  );

  // 2. Home Energy
  const electricityKwh = parseFloat(inputs.electricityKwh || 0); // monthly
  const electricClean = inputs.electricityClean === 'yes';
  const heatingFuel = parseFloat(inputs.heatingFuel || 0); // monthly Liters
  const heatingType = inputs.heatingType || 'gas'; // gas vs oil

  const elecFactor = electricClean ? CarbonFactors.energy.greenElectricity : CarbonFactors.energy.electricity;
  const heatFactor = heatingType === 'oil' ? CarbonFactors.energy.heatingOil : CarbonFactors.energy.naturalGas;

  breakdown.energy = Math.round(
    (electricityKwh * 12 * elecFactor) + 
    (heatingFuel * 12 * heatFactor)
  );

  // 3. Diet
  const dietType = inputs.dietType || 'average';
  breakdown.food = CarbonFactors.diet[dietType] || CarbonFactors.diet.average;

  // 4. Waste & Consumption
  const recycleRate = inputs.recycleRate || 'average';
  breakdown.waste = CarbonFactors.waste[recycleRate] || CarbonFactors.waste.average;

  // Total
  breakdown.total = breakdown.transport + breakdown.energy + breakdown.food + breakdown.waste;

  return breakdown;
}

/**
 * Gets a text grading based on emissions score compared to Global/EU baselines.
 */
function getCarbonGrade(totalEmissions) {
  if (totalEmissions < 2500) {
    return {
      title: "Eco Champion",
      color: "var(--primary-color)",
      description: "Exceptional! Your footprint is well within sustainable climate limits. You are setting a fantastic standard."
    };
  } else if (totalEmissions < 5000) {
    return {
      title: "Green Citizen",
      color: "var(--color-success)",
      description: "Great job! You are below the average footprint of most developed nations and close to the global average target."
    };
  } else if (totalEmissions < 10000) {
    return {
      title: "Carbon Consumer",
      color: "var(--color-warning)",
      description: "Moderate footprint. There are several simple lifestyle shifts (like food choices or transit habits) that can reduce your impact."
    };
  } else {
    return {
      title: "Carbon Giant",
      color: "var(--color-danger)",
      description: "High impact. Your emission level is contributing heavily to climate warming. Explore our reduction challenges to lower this."
    };
  }
}

// Expose functions globally
window.CarbonCalculator = {
  calculateCarbon,
  getCarbonGrade,
  Baselines,
  CarbonFactors
};
