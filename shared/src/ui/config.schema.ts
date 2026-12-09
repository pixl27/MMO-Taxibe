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
});

export type UiConfig = z.infer<typeof uiConfigSchema>;

export const configSchemas = [defineConfigSchema('client', 'ui', uiConfigSchema)];
