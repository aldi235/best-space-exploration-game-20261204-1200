// Chart data for the Hollow Reach sector: fourteen named systems, the warp
// lanes cartographers trust, story events and the contract ladder.
// Coordinates are fractions of the star-chart rectangle (0..1 on both axes).

export const SYSTEMS = [
  { id: "haven",    name: "Haven Anchorage", x: 0.10, y: 0.78, r: 17, kind: "station", type: "Orbital station",  temp: "21°C decks", grav: "0.9 g spin",  hazard: "Low",      samples: 1, data: 6,  c1: "#ffd98a", c2: "#b97a2e", ring: false, blurb: "Fuel, repairs and gossip for every cartographer in the Reach." },
  { id: "vesper",   name: "Vesper Prime",    x: 0.20, y: 0.55, r: 21, kind: "planet",  type: "Ocean world",      temp: "14°C mean",  grav: "1.02 g",      hazard: "Low",      samples: 4, data: 9,  c1: "#7fe7ff", c2: "#1668b8", ring: false, blurb: "One warm sea, no continents, plankton that glow at dusk." },
  { id: "kestrel",  name: "Kestrel's Rest",  x: 0.16, y: 0.30, r: 15, kind: "planet",  type: "Desert world",     temp: "41°C mean",  grav: "0.74 g",      hazard: "Dust storms", samples: 3, data: 7, c1: "#ffcf87", c2: "#c96a2c", ring: false, blurb: "Glass dunes sing when the evening wind crosses them." },
  { id: "mire",     name: "The Mire",        x: 0.34, y: 0.68, r: 19, kind: "planet",  type: "Swamp world",      temp: "27°C mean",  grav: "0.88 g",      hazard: "Spores",   samples: 6, data: 8,  c1: "#b8f28a", c2: "#2e7d46", ring: false, blurb: "Fungal towers taller than arcologies, breathing in slow waves." },
  { id: "orison",   name: "Orison",          x: 0.38, y: 0.42, r: 23, kind: "planet",  type: "Ringed giant",     temp: "-96°C cloud", grav: "2.31 g",    hazard: "Radiation", samples: 2, data: 14, c1: "#ffe3b3", c2: "#c98a4b", ring: true,  blurb: "A honey-coloured giant wearing rings of powdered moon." },
  { id: "pale",     name: "Pale Saint",      x: 0.30, y: 0.16, r: 16, kind: "planet",  type: "Ice world",        temp: "-58°C mean", grav: "0.61 g",      hazard: "Crevasses", samples: 5, data: 8,  c1: "#ffffff", c2: "#8fc7e8", ring: false, blurb: "A frozen ocean over a warm, dark, living sea." },
  { id: "cinder",   name: "Cinderfall",      x: 0.52, y: 0.82, r: 18, kind: "planet",  type: "Volcanic world",   temp: "88°C mean",  grav: "1.18 g",      hazard: "Eruptions", samples: 6, data: 10, c1: "#ffb37a", c2: "#8f2418", ring: false, blurb: "Lava rivers braid a black crust; ash falls like grey snow." },
  { id: "thalassa", name: "Thalassa Minor",  x: 0.55, y: 0.56, r: 20, kind: "planet",  type: "Garden world",     temp: "19°C mean",  grav: "0.97 g",      hazard: "Low",      samples: 7, data: 12, c1: "#9ff0c0", c2: "#1d7a8c", ring: false, blurb: "Forests, shallow seas and weather a sailor would weep for." },
  { id: "echo",     name: "Echo Vault",      x: 0.58, y: 0.30, r: 14, kind: "anomaly", type: "Derelict vault",   temp: "-12°C hull", grav: "0.12 g",      hazard: "Unknown",  samples: 3, data: 18, c1: "#d8b4ff", c2: "#5b2ea6", ring: true,  blurb: "A sealed archive older than every colony. It hums in prime numbers." },
  { id: "sable",    name: "Sable Reach",     x: 0.70, y: 0.72, r: 17, kind: "planet",  type: "Storm world",      temp: "6°C mean",   grav: "1.44 g",      hazard: "Ion storms", samples: 4, data: 11, c1: "#c9b8ff", c2: "#3d3a8f", ring: false, blurb: "A permanent violet hurricane with a calm, bright eye." },
  { id: "gloam",    name: "Gloam Market",    x: 0.74, y: 0.44, r: 16, kind: "station", type: "Trade station",    temp: "19°C decks", grav: "0.8 g spin",  hazard: "Pickpockets", samples: 1, data: 7, c1: "#ffb3d9", c2: "#8c2e6e", ring: false, blurb: "Buy anything, sell anything, ask nothing. Docking fees apply." },
  { id: "aurelia",  name: "Aurelia",         x: 0.82, y: 0.20, r: 22, kind: "planet",  type: "Crystal world",    temp: "33°C mean",  grav: "0.83 g",      hazard: "Glare",    samples: 8, data: 13, c1: "#fff3a6", c2: "#d9940d", ring: false, blurb: "Quartz continents split the sunrise into a thousand rainbows." },
  { id: "widow",    name: "Widow's Veil",    x: 0.88, y: 0.60, r: 15, kind: "anomaly", type: "Gravity anomaly",  temp: "Unmeasurable", grav: "Variable",  hazard: "Tides",    samples: 2, data: 20, c1: "#a6f2ff", c2: "#123a6e", ring: true,  blurb: "Light bends around something that is not there. Probably." },
  { id: "terminus", name: "Terminus",        x: 0.93, y: 0.86, r: 19, kind: "planet",  type: "Frontier world",   temp: "11°C mean",  grav: "1.05 g",      hazard: "Wildlife", samples: 7, data: 15, c1: "#ffc4a3", c2: "#7a4a8c", ring: false, blurb: "The last charted shore. Beyond it, the Reach goes quiet." },
];

export const LANES = [
  ["haven", "vesper"], ["haven", "mire"], ["vesper", "kestrel"], ["vesper", "orison"],
  ["kestrel", "pale"], ["pale", "orison"], ["mire", "cinder"], ["mire", "thalassa"],
  ["orison", "thalassa"], ["orison", "echo"], ["cinder", "sable"], ["thalassa", "sable"],
  ["thalassa", "gloam"], ["echo", "gloam"], ["echo", "aurelia"], ["gloam", "aurelia"],
  ["gloam", "widow"], ["sable", "widow"], ["sable", "terminus"], ["widow", "terminus"],
  ["haven", "cinder"], ["pale", "echo"],
];

export const EVENTS = [
  {
    title: "Drifting Seed Pod",
    body: "A melon-sized pod tumbles past the hull, warm to the touch and ticking softly. Its shell carries carved star-charts no one alive admits to drawing.",
    choices: [
      { label: "Bring it aboard", hint: "+4 samples, small hull risk", apply: { samples: 4, hull: -4 } },
      { label: "Scan from a distance", hint: "+8 data", apply: { data: 8 } },
      { label: "Let it drift", hint: "Nothing changes", apply: {} },
    ],
  },
  {
    title: "Distress Beacon",
    body: "A prospector's beacon repeats from an asteroid shadow: 'Air for six hours. Cargo is yours if we live.' The detour will burn fuel.",
    choices: [
      { label: "Answer the call", hint: "-10 fuel, +90 credits", apply: { fuel: -10, credits: 90 } },
      { label: "Relay the position", hint: "+5 data", apply: { data: 5 } },
      { label: "Stay on mission", hint: "Nothing changes", apply: {} },
    ],
  },
  {
    title: "Ion Squall",
    body: "Charged dust boils across the lane ahead. The shields sing, the compass spins, and the chart redraws itself for a heartbeat.",
    choices: [
      { label: "Ride it out", hint: "-9 hull, +6 data", apply: { hull: -9, data: 6 } },
      { label: "Burn around it", hint: "-12 fuel", apply: { fuel: -12 } },
      { label: "Vent and drift", hint: "-8 oxygen, +3 samples", apply: { oxygen: -8, samples: 3 } },
    ],
  },
  {
    title: "The Singing Wreck",
    body: "A freighter hulk rotates in silence, its cargo bays open like a mouth. Something inside still plays a waltz on a loop.",
    choices: [
      { label: "Salvage the bays", hint: "+70 credits, -5 hull", apply: { credits: 70, hull: -5 } },
      { label: "Record the waltz", hint: "+10 data", apply: { data: 10 } },
      { label: "Mark and move on", hint: "+2 samples", apply: { samples: 2 } },
    ],
  },
  {
    title: "Comet's Tail",
    body: "A blue comet crosses the lane, shedding ice crystals rich in oxygen and older than the sector itself.",
    choices: [
      { label: "Skim the tail", hint: "+18 oxygen, -4 hull", apply: { oxygen: 18, hull: -4 } },
      { label: "Sample the crystals", hint: "+5 samples", apply: { samples: 5 } },
      { label: "Watch it pass", hint: "+4 data", apply: { data: 4 } },
    ],
  },
  {
    title: "Stowaway",
    body: "A small, six-legged creature has nested in the sample freezer. It is eating the labels and looking extremely pleased with itself.",
    choices: [
      { label: "Adopt it as crew", hint: "-3 samples, +8 data", apply: { samples: -3, data: 8 } },
      { label: "Release it planetside", hint: "+40 credits from a collector", apply: { credits: 40 } },
      { label: "Build it a terrarium", hint: "-30 credits, +5 samples", apply: { credits: -30, samples: 5 } },
    ],
  },
];

export const CONTRACTS = [
  { text: "Survey 3 systems", goal: 3, metric: "mapped", reward: 120 },
  { text: "Collect 12 samples", goal: 12, metric: "samplesTotal", reward: 150 },
  { text: "Chart a station and a garden world", goal: 2, metric: "special", reward: 180 },
  { text: "Survey 8 systems", goal: 8, metric: "mapped", reward: 260 },
  { text: "Gather 80 survey data", goal: 80, metric: "dataTotal", reward: 300 },
  { text: "Survey 11 systems", goal: 11, metric: "mapped", reward: 420 },
  { text: "Complete the Grand Survey (14)", goal: 14, metric: "mapped", reward: 800 },
];

export const UPGRADES = [
  { id: "tank",    name: "Long Tank",     desc: "+30 max fuel",        cost: 140 },
  { id: "plating", name: "Hull Plating",  desc: "+30 max hull, repair 30", cost: 140 },
  { id: "scanner", name: "Deep Scanner",  desc: "+50% survey data",    cost: 180 },
  { id: "engine",  name: "Ion Engine",    desc: "Warps cost 25% less fuel", cost: 200 },
];
