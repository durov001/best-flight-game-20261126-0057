// MARSHWING — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window.
// The world map is a 3200x2200 river delta; the chase camera follows the seaplane.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

export const MAP = { width: 3200, height: 2200 };

export const PLANE = {
  length: 96,
  width: 34,
  maxSpeed: 430,
  cruiseSpeed: 260,
  minSpeed: 90,
  baseTurn: 2.4,
  climbRate: 14,
  tankCapacity: 100,
  bigTankCapacity: 140,
  fuelCapacity: 100,
  hullCapacity: 100,
};

export const TIDE = { cycle: 80, highSeconds: 40 };

export const FIRE = {
  spreadSeconds: 12,
  wetSeconds: 35,
  smolderSeconds: 8,
  burnSeconds: 45,
  maxBurning: 4,
  incidents: 7,
  firstIncidentSeconds: 12,
  incidentGapSeconds: 32,
  homesToLose: 6,
};

export const MISSIONS = {
  fireDousesNeeded: 3,
  escortGates: 3,
  deliveryVillages: 3,
  returnFuelMinimum: 25,
};

export const SCOOP = { seconds: 3, maxAlt: 25, maxSpeed: 200 };
export const RELEASE = { sprayAlt: 25, sprayRadius: 110, dropRadius: 60, tankCost: 25 };

export const LANDING = { maxSpeed: 160, maxAlt: 20, maxVs: 6.5, dockRadius: 130, bounceDamage: 10 };

export const PALETTE = {
  waterDeep: '#0d4a55',
  water: '#166b74',
  channel: '#1b7a86',
  lagoon: '#1f8a96',
  land: '#10231a',
  mangrove: '#1d4d2b',
  mangroveDark: '#143a20',
  sand: '#c9a86a',
  sandDark: '#a98c54',
  house: '#7a5a34',
  houseRoof: '#a8442c',
  windowLit: '#ffd27a',
  dock: '#8a6f3f',
  dockLight: '#ffe9a8',
  plane: '#ffd21f',
  planeDark: '#b8910a',
  planeTrim: '#1c2b33',
  fire: '#ff8c1a',
  fireHot: '#ffd23e',
  smoke: 'rgba(40,36,34,0.55)',
  foam: '#cfeef2',
  spray: '#bfe8ec',
  hudPanel: 'rgba(8,20,24,0.78)',
  hudText: '#eef4f0',
  hudMuted: '#9db8ae',
  hudAmber: '#ffb347',
  hudRed: '#ff5a4e',
  hudGreen: '#7ddc8a',
  ring: '#ffb347',
  buoy: '#ff6b35',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'marshwing.best';
