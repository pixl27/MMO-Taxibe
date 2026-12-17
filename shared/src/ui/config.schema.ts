// Config schema for the UI (M13): shared/config/client/ui.json.
import { defineConfigSchema, z } from '../schema.ts';

const pixels = z.number().int().min(0);
const millis = z.number().int().min(0);
const keyCode = z.string().min(1).describe('KeyboardEvent.code value, e.g. "Enter".');
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'color like "#bfd1e6"');

export const uiConfigSchema = z.strictObject({
  touch: z.strictObject({
    buttonSizeVh: z.number().min(5).max(50).describe('Big button size. Unit: % of screen height.'),
    buttonMinPx: pixels.describe('Smallest big button. Unit: CSS pixels.'),
    buttonMaxPx: pixels.describe('Largest big button. Unit: CSS pixels.'),
    smallButtonFactor: z.number().min(0.2).max(1).describe('Small button size, × big button.'),
    marginPx: pixels.describe('Gap between buttons and screen edges. Unit: CSS pixels.'),
  }),
  dashboard: z.strictObject({
    widthPx: pixels.describe('Width of the gauge cluster on a PC. Unit: CSS pixels.'),
    touchWidthPx: pixels.describe('Width of the gauge cluster on phones. Unit: CSS pixels.'),
    maxPixelRatio: z.number().min(1).max(3).describe('Sharpness cap on high-density screens.'),
    speedStepKmh: z.number().int().min(5).describe('Speed between two numbers on the dial.'),
    speedHeadroom: z
      .number()
      .min(1)
      .max(2)
      .describe('Speed dial end, × the vehicle top speed (rounded up to a step).'),
    rpmStep: z
      .number()
      .int()
      .min(100)
      .describe('Engine speed between two dial numbers. Unit: rpm.'),
    needleResponse: z
      .number()
      .positive()
      .describe('How fast the needles catch up (higher: stiffer). Unit: 1/s.'),
    colors: z.strictObject({
      face: color,
      rim: color,
      mark: color,
      danger: color.describe('Red zone of the rev counter, past the redline.'),
      needle: color,
      hub: color,
      hubRim: color,
      text: color,
      display: color.describe('Background of the gear and trip displays.'),
    }),
  }),
  minimap: z.strictObject({
    sizePx: pixels.describe('Side of the square minimap on a PC. Unit: CSS pixels.'),
    touchSizePx: pixels.describe('Side of the minimap on phones. Unit: CSS pixels.'),
    rangeMeters: z
      .number()
      .positive()
      .describe('Distance from the centre to the edge of the minimap. Unit: meters.'),
    pixelsPerMeter: z
      .number()
      .positive()
      .max(4)
      .describe('Resolution of the city drawn once for the minimap (memory: side² × this²).'),
    maxPixelRatio: z.number().min(1).max(3).describe('Sharpness cap on high-density screens.'),
    cornerRadiusPx: pixels.describe('Rounded corners. Unit: CSS pixels.'),
    routeWidthPx: z.number().positive().describe('Mission route line width. Unit: CSS pixels.'),
    iconSizePx: z.number().positive().describe('Place and objective icons. Unit: CSS pixels.'),
    playerSizePx: z.number().positive().describe('Player arrow length. Unit: CSS pixels.'),
    edgeInsetPx: z
      .number()
      .min(0)
      .describe('An objective out of range sticks to the edge this far inside. Unit: CSS pixels.'),
    colors: z.strictObject({
      road: color,
      block: color,
      park: color,
      building: color,
      wall: color,
      route: color.describe('Mission route.'),
      objective: color,
      player: color,
    }),
  }),
  training: z
    .strictObject({
      keys: z.strictObject({ toggle: keyCode.describe('Opens and closes it.'), close: keyCode }),
    })
    .describe('The Training Center (skills).'),
  traffic: z.strictObject({
    noticeMs: z
      .number()
      .int()
      .positive()
      .describe('An offense stays on screen this long. Unit: milliseconds.'),
  }),
  map: z
    .strictObject({
      marginPx: pixels.describe('Empty border around the map. Unit: CSS pixels.'),
      iconSizePx: pixels.describe('Place and objective icons. Unit: CSS pixels.'),
      playerSizePx: pixels.describe('Player arrow length. Unit: CSS pixels.'),
      stopSizePx: pixels.describe('Stop circles on the mission route. Unit: CSS pixels.'),
      routeWidthPx: z.number().positive().describe('Mission route line. Unit: CSS pixels.'),
      roadMinWidthPx: pixels.describe(
        'The speed road is drawn at least this wide. Unit: CSS pixels.',
      ),
      keys: z.strictObject({ toggle: keyCode.describe('Opens and closes it.'), close: keyCode }),
    })
    .describe('The big map. It uses the colors of the minimap.'),
  garage: z.strictObject({
    fadeMs: millis.describe('Going to black when entering or leaving. Unit: milliseconds.'),
    wheelStepMs: millis.describe('Shortest time between two wheel steps. Unit: milliseconds.'),
    swipeSettleMs: millis.describe(
      'A swipe is over after this long without scrolling. Unit: milliseconds.',
    ),
    keys: z.strictObject({
      enter: keyCode.describe('Goes in at the door; inside, buys or fits the chosen part.'),
      remove: z.array(keyCode).describe('Takes the chosen part off.'),
      leave: keyCode,
      next: z.array(keyCode),
      previous: z.array(keyCode),
      nextSection: z.array(keyCode),
      previousSection: z.array(keyCode),
    }),
  }),
  travel: z.strictObject({
    giveUpMs: millis.describe(
      'The game shows again if the trip was refused or lost. Unit: milliseconds.',
    ),
  }),
  connect: z.strictObject({
    nameStorageKey: z
      .string()
      .min(1)
      .describe('localStorage key remembering the name typed in the start box.'),
  }),
});

export type UiConfig = z.infer<typeof uiConfigSchema>;

export const configSchemas = [defineConfigSchema('client', 'ui', uiConfigSchema)];
