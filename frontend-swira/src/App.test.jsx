import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';

describe('Inicio de sesión desde Inicio', () => {
  let fetchMock;

  beforeEach(() => {
    window.history.replaceState({}, '', '/?login=1');
    window.scrollTo = vi.fn();
    localStorage.clear();
    fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({}) })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({ user: { id: 'user-1', name: 'Airam', email: 'airam@example.com' } }),
      })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [] });
    vi.stubGlobal('fetch', fetchMock);
  });

  it('envía solo correo y contraseña al iniciar sesión y abre el espacio personal', async () => {
    render(<App />);
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'AIRAM@EXAMPLE.COM' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), {
      target: { value: 'SafePassword123!' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Iniciar sesión' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    const [, loginOptions] = fetchMock.mock.calls[1];
    expect(JSON.parse(loginOptions.body)).toEqual({
      email: 'AIRAM@EXAMPLE.COM',
      password: 'SafePassword123!',
    });
    expect(await screen.findByRole('heading', { name: 'Hola, Airam.' })).toBeTruthy();
  });
});
