// Small leveled logger with scopes, used by every module on client and server.

export const LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

export type LogSink = (level: LogLevel, scope: string, message: string, data: unknown[]) => void;

export interface Logger {
  debug(message: string, ...data: unknown[]): void;
  info(message: string, ...data: unknown[]): void;
  warn(message: string, ...data: unknown[]): void;
  error(message: string, ...data: unknown[]): void;
  /** A logger for a sub-scope, e.g. `core` → `core/config`. */
  child(scope: string): Logger;
}

export const consoleSink: LogSink = (level, scope, message, data) => {
  console[level](`[${scope}] ${message}`, ...data);
};

export interface LoggerOptions {
  scope: string;
  level: LogLevel;
  sink?: LogSink;
}

export function createLogger({ scope, level, sink = consoleSink }: LoggerOptions): Logger {
  const minimum = LOG_LEVELS.indexOf(level);
  const write =
    (lvl: LogLevel) =>
    (message: string, ...data: unknown[]): void => {
      if (LOG_LEVELS.indexOf(lvl) >= minimum) sink(lvl, scope, message, data);
    };
  return {
    debug: write('debug'),
    info: write('info'),
    warn: write('warn'),
    error: write('error'),
    child: (child) => createLogger({ scope: `${scope}/${child}`, level, sink }),
  };
}
