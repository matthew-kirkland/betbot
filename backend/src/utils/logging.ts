import { LogLevel } from '@nestjs/common';

const ORDER: LogLevel[] = ['fatal', 'error', 'warn', 'log', 'debug', 'verbose'];

export function logLevels(): LogLevel[] {
  const flag = process.argv.find((a) => a.startsWith('--log-level='))?.split('=')[1];
  const threshold = (flag ?? process.env.LOG_LEVEL ?? 'log') as LogLevel;
  const i = ORDER.indexOf(threshold);
  return ORDER.slice(0, (i === -1 ? ORDER.indexOf('log') : i) + 1);
}
