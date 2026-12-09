import { describe, expect, it } from 'vitest';
import { parseWith, SchemaValidationError, z } from './schema.ts';

describe('parseWith', () => {
  const schema = z.strictObject({ fare: z.number().int().min(0) });

  it('returns parsed data', () => {
    expect(parseWith(schema, { fare: 400 }, 'Fare')).toEqual({ fare: 400 });
  });

  it('throws a readable error naming the context', () => {
    expect(() => parseWith(schema, { fare: -1 }, 'Line 147 fare')).toThrow(SchemaValidationError);
    expect(() => parseWith(schema, { fare: -1 }, 'Line 147 fare')).toThrow(
      /Line 147 fare is invalid/,
    );
  });
});
