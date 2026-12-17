/**
 * Сборка Express-приложения без listen — чтобы app можно было отдать в тесты.
 * Порядок middleware: helmet → cors → pino-http → cookie-parser → json →
 * csrf → auth → cache → routes → notFound → error.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import pino from 'pino';
import pinoHttp from 'pino-http';
import { env } from './config/env.js';
import apiRoutes from './routes/index.js';
import { cors } from './middleware/cors.js';
import { csrf } from './middleware/csrf.js';
import { loadUser } from './middleware/auth.js';
import { cacheHeaders } from './middleware/cache.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/error.js';

const here = path.dirname(fileURLToPath(import.meta.url));

const LEVEL_LABELS = {
  10: 'TRACE',
  20: 'DEBUG',
  30: 'INFO',
  40: 'WARN',
  50: 'ERROR',
  60: 'FATAL',
};

/** Человекочитаемый вывод pino в development (без внешних зависимостей). */
const prettyStream = {
  write(line) {
    let record;
    try {
      record = JSON.parse(line);
    } catch {
      process.stdout.write(line);
      return;
    }
    const time = new Date(record.time ?? Date.now()).toISOString().slice(11, 19);
    const level = LEVEL_LABELS[record.level] ?? record.level;
    const message = record.msg ?? '';
    const took =
      typeof record.responseTime === 'number' ? ` ${Math.round(record.responseTime)} ms` : '';
    console.log(`${time} ${String(level).padEnd(5)} ${message}${took}`);
    if (record.err?.stack) console.error(record.err.stack);
  },
};

function createLogger() {
  const isTest = env.NODE_ENV === 'test';
  const isDev = env.NODE_ENV === 'development';

  const options = {
    level: isTest ? 'silent' : env.LOG_LEVEL,
    redact: {
      paths: [
        'req.headers.cookie',
        'req.headers.authorization',
        'res.headers["set-cookie"]',
      ],
      censor: '[redacted]',
    },
  };

  return pino(options, isDev ? prettyStream : undefined);
}

/**
 * @returns {import('express').Express}
 */
export function createApp() {
  const app = express();
  const isProduction = env.NODE_ENV === 'production';
  const isTest = env.NODE_ENV === 'test';

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: isProduction
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:', 'https:'],
              fontSrc: ["'self'", 'data:'],
              connectSrc: ["'self'"],
              mediaSrc: ["'self'", 'https:'],
              frameSrc: ["'self'", 'https://www.youtube.com'],
            },
          }
        : false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(cors);

  app.use(
    pinoHttp({
      logger: createLogger(),
      autoLogging: !isTest,
      quietReqLogger: true,
      genReqId: (req) => req.headers['x-request-id'] ?? crypto.randomUUID(),
      customSuccessMessage: (req, res) => `${req.method} ${req.originalUrl} ${res.statusCode}`,
      customErrorMessage: (req, res) => `${req.method} ${req.originalUrl} ${res.statusCode}`,
      customLogLevel: (req, res, error) => {
        if (error || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
    }),
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '100kb' }));
  app.use(csrf);
  app.use(loadUser);

  app.use('/api', cacheHeaders, apiRoutes);

  // Production: статика SPA + history fallback на не-/api маршруты.
  const clientDist = path.resolve(here, '../../client/dist');
  if (isProduction && fs.existsSync(path.join(clientDist, 'index.html'))) {
    app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (req.path.startsWith('/api')) return next();
      res.set('Cache-Control', 'no-cache');
      return res.sendFile(path.join(clientDist, 'index.html'), (error) => {
        if (error) next(error);
      });
    });
  } else if (isProduction) {
    console.warn('[app] client/dist не найден — SPA не раздаётся (history fallback отключён)');
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

export default createApp;
