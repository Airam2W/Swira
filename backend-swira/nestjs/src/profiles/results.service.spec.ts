import { ConfigService } from '@nestjs/config';
import { Model, Types } from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Prediction } from './prediction.schema.js';
import { ProfilesService } from './profiles.service.js';
import { ResultsService } from './results.service.js';

const ownerId = '507f1f77bcf86cd799439011';
const profileId = '507f1f77bcf86cd799439012';

describe('ResultsService: comunicación y conversión para el servicio AI', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('envía el contrato clínico/conductual, interpreta la respuesta y guarda la guía', async () => {
    const profile = {
      _id: new Types.ObjectId(profileId), name: 'Perfil de prueba', age: 52, sex: 'male',
      weightKg: 80, heightCm: 175, fastingGlucose: 110, a1c: 5.9, hypertensionHigh: true,
      education: 'undergraduate', incomeMonthlyMxn: '30000_37500', physicalActivity30d: false,
    };
    const profileService = { getForOwner: vi.fn().mockResolvedValue(profile) };
    const saved = {
      _id: new Types.ObjectId(), clinicalProbability: 32.5, behavioralProbability: 18.75,
      summary: 'Guía de prueba', explanations: ['Factor de prueba'], recommendations: ['Sugerencia'],
      chartData: { radar: { values: [] } }, generatedAt: new Date(), refreshedAt: new Date(),
    };
    const historyQuery = { sort: vi.fn().mockReturnThis(), lean: vi.fn().mockResolvedValue([saved]) };
    const predictionModel = {
      findOne: vi.fn().mockReturnValue({ sort: () => ({ lean: async () => null }) }),
      find: vi.fn().mockReturnValue(historyQuery),
      create: vi.fn().mockResolvedValue({ toObject: () => saved }),
    };
    const config = { get: () => 'http://ai-service.test' };
    const aiResponse = {
      prediccionClinica: 32.5,
      prediccionConductual: 18.75,
      resumen: 'Guía de prueba',
      explicaciones: ['Factor de prueba'],
      recomendaciones: ['Sugerencia'],
      datosGraficas: { radar: { values: [] } },
    };
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(aiResponse), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    }));
    vi.stubGlobal('fetch', fetchMock);
    const service = new ResultsService(
      profileService as unknown as ProfilesService,
      config as unknown as ConfigService,
      predictionModel as unknown as Model<Prediction>,
    );

    const result = await service.createOrReuse(ownerId, profileId, 'signed-session-token');

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://ai-service.test/api/sistemaExperto/obtenerGuiaCompleta');
    expect(new Headers(options.headers).get('Authorization')).toBe('Bearer signed-session-token');
    const requestBody = JSON.parse(options.body as string);
    expect(requestBody.clinico).toMatchObject({ edad: 52, imc: 26.12, glu_suero: 110, HighBP: 1, Sex: 1 });
    expect(requestBody.conductual).toMatchObject({ Age: 52, BMI: 26.12, Education: 5, Income: 4, PhysActivity: 0 });
    expect(result.guide.clinicalProbability).toBe(32.5);
    expect(result.guide.summary).toBe('Guía de prueba');
    expect(result.reused).toBe(false);
    expect(predictionModel.create).toHaveBeenCalledOnce();
  });
});
