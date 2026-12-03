import { LOG_REDACT_PATHS } from '@angia/crypto';
import { pino, type DestinationStream, type Logger } from 'pino';

export function createApiLogger(
  config: { readonly LOG_LEVEL: string; readonly STACK: string },
  stream?: DestinationStream,
): Logger {
  return pino(
    {
      level: config.LOG_LEVEL,
      base: { service: 'angia-api', stack: config.STACK },
      redact: [...LOG_REDACT_PATHS],
    },
    stream,
  );
}
