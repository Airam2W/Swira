import { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { TestingModule, Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { Connection } from 'mongoose';
import request from 'supertest';
import { App } from 'supertest/types.js';

describe('Auth y perfiles (integración MongoDB)', () => {
  let app: INestApplication<App>;
  let session: ReturnType<typeof request.agent>;

  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'ci-test-jwt-secret-with-at-least-thirty-two-characters';
    process.env.FRONTEND_URL ??= 'http://localhost:5173';
    process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017';
    process.env.MONGODB_DB_NAME = 'swira_ci_tests';
    const { AppModule } = await import('../src/app.module.js');
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    session = request.agent(app.getHttpServer());
  }, 30_000);

  afterAll(async () => {
    await app?.close();
  });

  it('registra, inicia sesión con correo en mayúsculas y protege las operaciones de perfiles', async () => {
    const origin = 'http://localhost:5173';
    const email = `swira.ci.${randomUUID()}@example.com`;
    const credentials = { name: 'Prueba Swira', email, password: 'SafePassword123!' };

    const registered = await session.post('/auth/register').set('Origin', origin).send(credentials).expect(201);
    expect(registered.body.user.email).toBe(credentials.email);
    expect(registered.headers['set-cookie'][0]).toContain('HttpOnly');

    await app.get<Connection>(getConnectionToken()).collection('usuarios').updateOne(
      { email }, { $set: { email: email.toUpperCase() } },
    );

    await session.post('/auth/login').set('Origin', origin)
      .send({ email: `  ${email.toLowerCase()}  `, password: credentials.password }).expect(201);
    await request(app.getHttpServer()).post('/auth/register').set('Origin', origin)
      .send({ ...credentials, email: email.toUpperCase() }).expect(409);
    await session.get('/auth/me').expect(200).expect(({ body }) => {
      expect(body.user.email).toBe(email.toUpperCase());
    });

    const created = await session.post('/profiles').set('Origin', origin)
      .send({ name: 'Perfil integrado' }).expect(201);
    expect(created.body.name).toBe('Perfil integrado');

    await session.post('/profiles').set('Origin', origin)
      .send({ $set: { name: 'Intento de operador' } }).expect(400);

    const otherSession = request.agent(app.getHttpServer());
    await otherSession.post('/auth/register').set('Origin', origin).send({
      name: 'Otra cuenta', email: `otra.ci.${randomUUID()}@example.com`, password: 'SafePassword123!',
    }).expect(201);
    await otherSession.get(`/profiles/${created.body._id}`).expect(404);

    await session.delete(`/profiles/${created.body._id}`).set('Origin', origin).expect(200);
    await session.get(`/profiles/${created.body._id}`).expect(404);
  }, 30_000);
});
