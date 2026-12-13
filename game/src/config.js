// Emberline level table and palette. Difficulty grows for a reason each level:
// bigger mazes, then a key and gate, then patrolling sentries, then darkness,
// then everything at once with two keys.
export const LEVELS = [
  { name: 'The Gatehouse', cols: 15, rows: 11, keys: 0, sentries: 0, view: 5.2, braid: 0.10, oil: 100,
    objective: 'Follow the ember beacon to the marked EXIT.' },
  { name: 'Flooded Stacks', cols: 19, rows: 13, keys: 1, sentries: 0, view: 4.8, braid: 0.08, oil: 100,
    objective: 'Find the brass key. The gate on the way out is locked.' },
  { name: 'Sentry Rows', cols: 23, rows: 15, keys: 1, sentries: 2, view: 4.6, braid: 0.12, oil: 110,
    objective: 'Sentries patrol the rows. Caught means back to the gate, +10s.' },
  { name: 'The Dark Archive', cols: 27, rows: 17, keys: 1, sentries: 2, view: 3.6, braid: 0.10, oil: 120,
    objective: 'Your lantern is small here. Flare to read the map, but oil burns.' },
  { name: 'The Sunken Crown', cols: 31, rows: 19, keys: 2, sentries: 3, view: 4.2, braid: 0.14, oil: 140,
    objective: 'Two keys, two gates, three sentries. Bring the crown light home.' },
];

export const PALETTE = {
  ink: '#0a0e16', panel: '#101623', panelEdge: '#2a3550',
  parchment: '#e8dcc0', dim: '#9aa7bd', faint: '#5d6b84',
  ember: '#ffb454', emberHot: '#ffd98a', teal: '#3fe0c5', tealDeep: '#127a6d',
  wallTop: '#46587a', wallFace: '#26334d', wallDark: '#182238',
  floorA: '#1c2739', floorB: '#17202f', moss: '#2e6b57',
  danger: '#ff5d5d', key: '#ffd166', chalk: '#f4f1e6',
};

export const VIEW = { width: 1280, height: 720, worldX: 24, worldY: 84, worldW: 856, worldH: 612, panelX: 896, panelW: 360 };
export const TILE = 62;
export const PLAYER_SPEED = 4.4;      // cells per second
export const SPRINT_SPEED = 6.8;
export const SENTRY_STEP = 0.52;      // seconds per patrol cell
export const FLARE_OIL = 12;
export const CATCH_PENALTY = 10;      // seconds added when a sentry catches you
