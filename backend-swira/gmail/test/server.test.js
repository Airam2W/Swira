import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createHmac } from 'node:crypto';
import { afterEach, test } from 'node:test';
import { createApp } from '../src/server.js';

const origin = 'http://localhost:5173';
const secret = 'ci-jwt-secret-for-testing-with-at-least-32-characters';
const env = {
  GMAIL_ALLOWED_ORIGINS: origin,
  GMAIL_USER_EMAIL: 'support@swira.example',
  SWIRA_JWT_SECRET: secret,
};
const servers = [];

async function startServer({ send = async () => {} } = {}) {
  const sent = [];
  const app = createApp({ env, mailer: { send: async (message) => { sent.push(message); await send(message); } } });
  const server = app.listen(0, '127.0.0.1');
  servers.push(server);
  await once(server, 'listening');
  const address = server.address();
  return { baseUrl: `http://127.0.0.1:${address.port}`, sent };
}

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  })));
});

function signedGuideToken() {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const header = encode({ alg: 'HS256', typ: 'JWT' });
  const payload = encode({
    sub: '507f1f77bcf86cd799439011',
    email: 'member@example.com',
    scope: 'gmail:send-guide',
    aud: 'swira-gmail',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 120,
  });
  const content = `${header}.${payload}`;
  return `${content}.${createHmac('sha256', secret).update(content).digest('base64url')}`;
}

test('health publica estado y cabeceras de seguridad', async () => {
  const { baseUrl } = await startServer();
  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-health-status'), 'healthy');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.deepEqual(await response.json(), { status: 'ok', service: 'swira-gmail' });
});

test('contacto valida el cuerpo y envía al destinatario fijo sin abrir el cliente local de correo', async () => {
  const { baseUrl, sent } = await startServer();
  const response = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Ana', email: 'ana@example.com', message: '<hola>', language: 'en' }),
  });
  assert.equal(response.status, 202);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, env.GMAIL_USER_EMAIL);
  assert.equal(sent[0].replyTo, 'ana@example.com');
  assert.equal(sent[0].subject, 'Swira support message');
  assert.match(sent[0].html, /&lt;hola&gt;/);

  const invalid = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: '   ' }),
  });
  assert.equal(invalid.status, 400);
  assert.equal(sent.length, 1);
});

test('guía requiere el token de alcance limitado y usa el correo firmado como destinatario', async () => {
  const { baseUrl, sent } = await startServer();
  const payload = {
    profileName: 'Perfil', summary: 'Resumen', explanations: ['Explicación'], recommendations: ['Consejo'],
    clinicalProbability: 31.25, behavioralProbability: 22.5, language: 'es',
  };
  const denied = await fetch(`${baseUrl}/api/guides/email`, {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  assert.equal(denied.status, 401);

  const allowed = await fetch(`${baseUrl}/api/guides/email`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json', Authorization: `Bearer ${signedGuideToken()}` },
    body: JSON.stringify(payload),
  });
  assert.equal(allowed.status, 202);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'member@example.com');
  assert.match(sent[0].subject, /Perfil/);
});

test('limita los envíos de contacto para contener spam', async () => {
  const { baseUrl } = await startServer();
  const send = () => fetch(`${baseUrl}/api/contact`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Mensaje de prueba' }),
  });
  for (let attempt = 0; attempt < 4; attempt += 1) assert.equal((await send()).status, 202);
  const limited = await send();
  assert.equal(limited.status, 429);
  assert.match((await limited.json()).message, /espera/i);
});
