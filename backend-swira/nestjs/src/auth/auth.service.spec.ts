import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Model } from 'mongoose';
import { scryptSync } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { User, UserDocument } from './user.schema.js';
import { AuthService } from './auth.service.js';

const secret = 'test-jwt-secret-with-at-least-thirty-two-characters';
const userId = '507f1f77bcf86cd799439011';
const salt = Buffer.from('1234567890abcdef');
const passwordHash = `${salt.toString('hex')}:${scryptSync('StrongPass123!', salt, 64).toString('hex')}`;

function queryReturning(value: unknown) {
  const query = {
    collation: vi.fn(),
    select: vi.fn(),
  };
  query.collation.mockReturnValue(query);
  query.select.mockResolvedValue(value);
  return query;
}

describe('AuthService', () => {
  let service: AuthService;
  let users: { findOne: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    users = { findOne: vi.fn(), create: vi.fn() };
    service = new AuthService(
      users as unknown as Model<User>,
      { get: () => secret } as unknown as ConfigService,
    );
  });

  it('permite iniciar sesión sin importar mayúsculas o espacios en el correo', async () => {
    const user = {
      id: userId,
      name: 'Airam',
      email: 'airam@example.com',
      passwordHash,
    };
    const query = queryReturning(user);
    users.findOne.mockReturnValue(query);

    const result = await service.login({ email: '  AIRAM@EXAMPLE.COM  ', password: 'StrongPass123!' });

    expect(users.findOne).toHaveBeenCalledWith({ email: 'airam@example.com' });
    expect(query.collation).toHaveBeenCalledWith({ locale: 'en', strength: 2 });
    expect(query.select).toHaveBeenCalledWith('+passwordHash');
    expect(result.user.email).toBe('airam@example.com');
    expect(result.token).toEqual(expect.any(String));
  });

  it('mantiene el mismo mensaje de error para credenciales incorrectas', async () => {
    const query = queryReturning(null);
    users.findOne.mockReturnValue(query);

    await expect(service.login({ email: 'nobody@example.com', password: 'WrongPass123!' }))
      .rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('no acepta campos inesperados en el cuerpo de inicio de sesión', async () => {
    await expect(service.login({ email: 'airam@example.com', password: 'StrongPass123!', name: 'Airam' }))
      .rejects.toBeInstanceOf(UnauthorizedException);
    expect(users.findOne).not.toHaveBeenCalled();
  });

  it('guarda el correo de registro en minúsculas y nunca la contraseña original', async () => {
    const query = queryReturning(null);
    users.findOne.mockReturnValue(query);
    users.create.mockResolvedValue({
      id: userId, name: 'Airam', email: 'airam@example.com', role: 'user',
    } as UserDocument);

    await service.register({ name: 'Airam', email: 'AIRAM@EXAMPLE.COM', password: 'StrongPass123!' });

    const saved = users.create.mock.calls[0][0] as { email: string; passwordHash: string };
    expect(saved.email).toBe('airam@example.com');
    expect(saved.passwordHash).not.toContain('StrongPass123!');
    expect(saved.passwordHash).toMatch(/^[a-f0-9]{32}:[a-f0-9]{128}$/);
  });
});
