// Typed access to config values (CLAUDE.md rule 11: no magic numbers).
//
// Each module declares a key per config domain in its shared `config.ts`:
//   export const loopConfig = configKey<LoopConfig>('client', 'loop');
// and reads it with config.get(loopConfig). Values live in shared/config/<side>/<domain>.json,
// validated against the module's schema in `config.schema.ts`.
//
// Sides: "client" files are bundled into the game client and also readable by the server;
// "server" files never leave the server (hidden values such as bribe odds go there).

export const CONFIG_SIDES = ['client', 'server'] as const;
export type ConfigSide = (typeof CONFIG_SIDES)[number];

export interface ConfigKey<Value> {
  readonly side: ConfigSide;
  readonly domain: string;
  /** Type-only marker carrying the value type; never set at runtime. */
  readonly valueType?: Value;
}

export function configKey<Value>(side: ConfigSide, domain: string): ConfigKey<Value> {
  return { side, domain };
}

/** Stable id of a config domain, e.g. "client/loop". */
export function configId(side: ConfigSide, domain: string): string {
  return `${side}/${domain}`;
}

export interface ConfigReader {
  get<Value>(key: ConfigKey<Value>): Value;
  has(key: ConfigKey<unknown>): boolean;
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/**
 * A reader over already validated values, keyed by configId(). Values are frozen so no module
 * can change a setting for everyone else at runtime.
 */
export function createConfigReader(values: ReadonlyMap<string, unknown>): ConfigReader {
  const frozen = new Map<string, unknown>();
  for (const [id, value] of values) frozen.set(id, deepFreeze(structuredClone(value)));
  return {
    get<Value>(key: ConfigKey<Value>): Value {
      const id = configId(key.side, key.domain);
      if (!frozen.has(id)) {
        throw new ConfigError(
          `Config "${id}" is not loaded. Expected file shared/config/${id}.json with a schema.`,
        );
      }
      return frozen.get(id) as Value;
    },
    has(key) {
      return frozen.has(configId(key.side, key.domain));
    },
  };
}
