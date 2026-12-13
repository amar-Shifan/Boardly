import winston from 'winston';
import { env } from './env.js';

const { combine, timestamp, json, colorize, printf, errors } = winston.format;

// Dev: one readable line. Extra fields (requestId, stack…) are appended as JSON.
const devFormat = printf(({ level, message, timestamp, ...meta }) => {
  const extra = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
  return `${timestamp} ${level}: ${message}${extra}`;
});

export const logger = winston.createLogger({
  level: env.NODE_ENV === 'production' ? 'info' : 'debug',
  // Keep test output clean; tests that care about logging spy on the logger.
  silent: env.NODE_ENV === 'test',
  format:
    env.NODE_ENV === 'production'
      ? combine(errors({ stack: true }), timestamp(), json())
      : combine(errors({ stack: true }), colorize(), timestamp({ format: 'HH:mm:ss' }), devFormat),
  transports: [new winston.transports.Console()],
});
