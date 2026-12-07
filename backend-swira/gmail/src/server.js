import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { createGuideAuth, createOriginGuard } from './auth.js';
import { createMailService } from './mail.js';
import {
  makeContactEmail, makeGuideEmail, supportedLanguage,
  validateContactBody, validateGuideBody,
} from './templates.js';

export function createApp({ env = process.env, mailer: suppliedMailer } = {}) {
  const allowedOrigins = new Set((env.GMAIL_ALLOWED_ORIGINS ?? 'http://localhost:5173')
    .split(',').map((origin) => {
      try { return new URL(origin.trim()).origin; } catch { return ''; }
    }).filter(Boolean));
  const senderEmail = env.GMAIL_USER_EMAIL?.trim().toLowerCase() ?? '';
  const recipientIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(senderEmail);
  const secret = env.SWIRA_JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error('SWIRA_JWT_SECRET debe coincidir con JWT_SECRET en NestJS y tener al menos 32 caracteres.');
  if (!recipientIsValid) throw new Error('GMAIL_USER_EMAIL debe ser una dirección válida.');
  const mailer = suppliedMailer ?? createMailService(env);

  const app = express();
  const verifyOrigin = createOriginGuard(allowedOrigins);
  const requireGuideToken = createGuideAuth(secret);

  app.disable('x-powered-by');
  app.set('trust proxy', env.NODE_ENV === 'production' ? 1 : false);
  app.use(helmet());
  app.use(cors({
    origin(origin, callback) {
      return callback(null, Boolean(origin && allowedOrigins.has(origin)));
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  }));

  const contactLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 4, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { message: 'Por seguridad, espera un poco antes de volver a enviar un mensaje.' },
    skip: (req) => req.method !== 'POST',
    handler: (_req, res) => res.status(429).json({ message: 'Por seguridad, espera un poco antes de volver a enviar un mensaje.' }) });
  const guideLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { message: 'Por seguridad, espera un poco antes de volver a enviar tu guía.' },
    skip: (req) => req.method !== 'POST',
    keyGenerator: (req) => req.swiraUser.id,
    handler: (_req, res) => res.status(429).json({ message: 'Por seguridad, espera un poco antes de volver a enviar tu guía.' }) });

  app.use('/api/contact', contactLimit);
  app.use('/api/guides/email', requireGuideToken, guideLimit);
  app.use(express.json({ limit: '96kb', strict: true }));

  app.get('/health', (_req, res) => res.set({ 'Cache-Control': 'no-store', 'X-Health-Status': 'healthy' }).status(200).json({ status: 'ok', service: 'swira-gmail' }));

  app.post('/api/contact', verifyOrigin, async (req, res) => {
    const language = supportedLanguage(req.body?.language);
    const parsed = validateContactBody(req.body, language);
    if (parsed.error) return res.status(400).json({ message: parsed.error });
    const email = makeContactEmail(parsed.value);
    try {
      await mailer.send({ to: senderEmail, ...email });
      return res.status(202).json({ message: language === 'en' ? 'Your message has been sent.' : language === 'nah' ? 'Motlajtol otitlan.' : 'Tu mensaje se envió correctamente.' });
    } catch (error) {
      console.error('Gmail contact delivery failed:', error?.code ?? error?.name ?? 'unknown');
      return res.status(502).json({ message: language === 'en' ? 'We could not send the message right now. Please try again.' : language === 'nah' ? 'Axkan amo weli motitlan. Xijyokoya uan xijyejyeko oksejpa.' : 'No pudimos enviar el mensaje en este momento. Inténtalo de nuevo.' });
    }
  });

  app.post('/api/guides/email', verifyOrigin, async (req, res) => {
    const guide = validateGuideBody(req.body);
    if (!guide) return res.status(400).json({ message: 'Revisa la guía e inténtalo de nuevo.' });
    const language = supportedLanguage(req.body?.language);
    const email = makeGuideEmail(guide, language);
    try {
      // Recipient comes only from the signed short-lived Swira session assertion.
      await mailer.send({ to: req.swiraUser.email, ...email });
      return res.status(202).json({ message: language === 'en' ? 'The guide was sent to your account email.' : language === 'nah' ? 'Moyekanalistli otitlan ipan mocorreo.' : 'La guía se envió al correo de tu cuenta.' });
    } catch (error) {
      console.error('Gmail guide delivery failed:', error?.code ?? error?.name ?? 'unknown');
      return res.status(502).json({ message: language === 'en' ? 'We could not send the guide right now. Please try again.' : language === 'nah' ? 'Axkan amo weli motitlan moyekanalistli. Xijyejyeko oksejpa.' : 'No pudimos enviar la guía en este momento. Inténtalo de nuevo.' });
    }
  });

  app.use((error, _req, res, _next) => {
    if (error?.type === 'entity.too.large') return res.status(413).json({ message: 'El mensaje supera el tamaño permitido.' });
    if (error instanceof SyntaxError && 'body' in error) return res.status(400).json({ message: 'Revisa el formato del mensaje.' });
    if (error?.message === 'Origin not allowed.') return res.status(403).json({ message: 'No se pudo validar el origen de la solicitud.' });
    console.error('Gmail service request failed:', error?.name ?? 'unknown');
    return res.status(500).json({ message: 'No se pudo completar la solicitud. Inténtalo más tarde.' });
  });

  return app;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const port = Number(process.env.PORT ?? 4000);
  createApp().listen(port, '0.0.0.0', () => console.log(`Swira Gmail service listening on port ${port}`));
}
