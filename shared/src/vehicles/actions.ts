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
