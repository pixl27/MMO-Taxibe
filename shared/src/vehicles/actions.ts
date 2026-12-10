// The driving actions players trigger (keyboard, touch buttons). Shared by input, UI and config.
export const DRIVE_ACTIONS = [
  'forward',
  'back',
  'left',
  'right',
  'handbrake',
  'reset',
  'camera',
] as const;

export type DriveAction = (typeof DRIVE_ACTIONS)[number];

// The levels the driving module can open; `?level=<id>` in the page URL picks one.
export const DRIVING_LEVELS = ['test-city', 'test-track'] as const;

export type DrivingLevel = (typeof DRIVING_LEVELS)[number];
