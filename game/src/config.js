// Tideglass Cartographer — shared constants: palette, levels, tuning.
export const VIEW = { width: 1280, height: 720 };
export const BOARD = { x: 18, y: 64, width: 872, height: 632 };
export const PANEL = { x: 906, y: 18, width: 356, height: 684 };

export const LEVELS = [
  { name: 'Shallows of First Charts', cols: 17, rows: 13, gates: 3, loops: 7, oxygen: 150 },
  { name: 'Prism Reef Crossing', cols: 21, rows: 15, gates: 5, loops: 10, oxygen: 190 },
  { name: 'The Sunken Atlas', cols: 25, rows: 17, gates: 7, loops: 13, oxygen: 240 },
];

export const RULES = {
  pearlsNeeded: 3,
  airBubbles: 5,
  sightRadius: 3,
  sonarRadius: 7,
  sonarCostSeconds: 5,
  tidePeriodSteps: 6,
  oxygenPerStep: 1,
  oxygenPerBubble: 45,
  stepMillis: 130,
};

export const PALETTE = {
  deepWater: '#073b4c',
  midWater: '#0b6e7f',
  lagoon: '#12a5b4',
  foam: '#e8fbff',
  sand: '#ffe8b3',
  sandShade: '#f7cf7d',
  coral: '#ff6b6b',
  coralDark: '#d64550',
  kelp: '#2ec4a6',
  gold: '#ffc93c',
  goldDark: '#e09f1f',
  pearl: '#ffffff',
  ink: '#06303d',
  panel: '#083f52',
  panelEdge: '#1b8aa0',
  dimTile: '#0a5568',
  dimWall: '#0e7286',
  glassWall: '#9be7f2',
  glassEdge: '#e6fbff',
};

export const FONT = 'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
export function font(weight, size) { return `${weight} ${size}px ${FONT}`; }
