// Config schema for the UI (M13): shared/config/client/ui.json.
import { defineConfigSchema, z } from '../schema.ts';

const pixels = z.number().int().min(0);

export const uiConfigSchema = z.strictObject({
  touch: z.strictObject({
    buttonSizeVh: z.number().min(5).max(50).describe('Big button size. Unit: % of screen height.'),
    buttonMinPx: pixels.describe('Smallest big button. Unit: CSS pixels.'),
    buttonMaxPx: pixels.describe('Largest big button. Unit: CSS pixels.'),
    smallButtonFactor: z.number().min(0.2).max(1).describe('Small button size, × big button.'),
    marginPx: pixels.describe('Gap between buttons and screen edges. Unit: CSS pixels.'),
  }),
  garage: z.strictObject({
    toggleKeys: z
      .array(z.string().min(1))
      .min(1)
      .describe('Keyboard codes (KeyboardEvent.code) that open and close the garage.'),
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
