import { render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import es from '../locales/es.json';
import { ResultsPage } from './ResultsPage.jsx';

describe('Interfaz de resultados', () => {
  let fetchMock;

  beforeEach(() => {
    const profile = { _id: 'profile-1', name: 'Alex', age: 45, sex: 'female' };
    const guide = {
      id: 'guide-1', clinicalProbability: 25.5, behavioralProbability: 38.25,
      summary: 'Resumen orientativo de prueba', explanations: [], recommendations: [],
      chartData: {}, generatedAt: '2026-12-06T10:00:00.000Z', refreshedAt: '2026-12-06T10:00:00.000Z',
    };
    const response = (body) => ({ ok: true, status: 200, json: async () => body });
    fetchMock = vi.fn()
      .mockResolvedValueOnce(response(profile))
      .mockResolvedValueOnce(response({ profile, guide, history: [guide], reused: false }));
    vi.stubGlobal('fetch', fetchMock);
  });

  it('carga el perfil y presenta las estimaciones de la guía recibida', async () => {
    render(
      <ResultsPage
        apiUrl="http://backend.test"
        gmailApiUrl="http://gmail.test"
        profileId="profile-1"
        user={{ name: 'Alex', email: 'alex@example.com' }}
        lang="es"
        t={es}
        changeLanguage={vi.fn()}
        theme="light"
        onToggleTheme={vi.fn()}
        onSignOut={vi.fn()}
        onNavigate={vi.fn()}
        onSessionExpired={vi.fn()}
      />,
    );

    expect(await screen.findByRole('heading', { name: 'Aquí está tu guía, Alex' })).toBeTruthy();
    const scoreSection = within(screen.getByRole('region', { name: es.results.scoreSection }));
    expect(scoreSection.getByText('25.50%')).toBeTruthy();
    expect(scoreSection.getByText('38.25%')).toBeTruthy();
    expect(screen.getByText('Resumen orientativo de prueba')).toBeTruthy();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock.mock.calls[1][0]).toBe('http://backend.test/profiles/profile-1/guides');
  });
});
