import { NestFactory } from '@nestjs/core';
import express from 'express';
import mongoose from 'mongoose';
import { AppModule } from './app.module.js';

type RateBucket = { count: number; resetAt: number };
const rateBuckets = new Map<string, RateBucket>();

function requestProtections(app: Awaited<ReturnType<typeof NestFactory.create>>) {
  const server = app.getHttpAdapter().getInstance();
  server.disable('x-powered-by');
  server.set('trust proxy', process.env.NODE_ENV?.toLowerCase() === 'production' ? 1 : false);
  server.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    res.setHeader('Cache-Control', 'no-store');
    if (process.env.NODE_ENV?.toLowerCase() === 'production') {
      res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
    }
    const now = Date.now();
    if (rateBuckets.size > 10000) {
      for (const [key, bucket] of rateBuckets) if (bucket.resetAt <= now) rateBuckets.delete(key);
    }
    const path = req.path;
    const sensitive = path === '/auth/login' || path === '/auth/register';
    const windowMs = sensitive ? 15 * 60_000 : 60_000;
    const limit = sensitive ? 8 : 180;
    const key = `${req.ip ?? req.socket.remoteAddress}:${path === '/auth/login' ? 'login' : path === '/auth/register' ? 'register' : path.startsWith('/auth/') ? 'auth' : 'api'}`;
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    else if (++bucket.count > limit) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
      res.status(429).json({ statusCode: 429, message: 'Se recibieron demasiadas solicitudes. Espera un momento e inténtalo de nuevo.' });
      return;
    }
    next();
  });
  server.use(express.json({ limit: '64kb', strict: true }));
  server.use(express.urlencoded({ extended: false, limit: '16kb', parameterLimit: 100 }));
}

async function bootstrap() {
  mongoose.set('sanitizeFilter', true);
  mongoose.set('strictQuery', 'throw');
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  requestProtections(app);

  const configuredOrigins = (process.env.FRONTEND_URL ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => {
      try {
        return new URL(origin.trim()).origin;
      } catch {
        return '';
      }
    })
    .filter(Boolean);
  app.enableCors({
    origin: configuredOrigins,
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
    maxAge: 600,
  });

  const port = process.env.PORT ?? 3000;
  const env = process.env.NODE_ENV ?? 'dev';

  await app.listen(port, '0.0.0.0');

  console.log(`🟢 Servidor corriendo en el puerto: ${port} 🟢`);
  console.log(`⚡ Entorno activo: ${env} ⚡`);
  console.log(`🔗 URL local: http://localhost:${port} 🔗`);
}
bootstrap().catch((error: unknown) => {
  console.error('No se pudo iniciar Swira:', error);
  process.exit(1);
});
