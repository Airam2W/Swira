import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import es from '../locales/es.json';
import { ProfileEditor } from './ProfilesPage.jsx';

describe('Formulario de perfiles', () => {
  it('muestra validación en tiempo real y no guarda datos inválidos', async () => {
    const onSubmit = vi.fn();
    render(
      <ProfileEditor
        mode="create"
        profile={null}
        saving={false}
        error=""
        t={es}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Glucosa en ayunas/i), {
      target: { value: '10' },
    });
    expect(await screen.findByText(/entre 20 y 800/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: es.panel.saveProfile }));
    expect(screen.getByText('Escribe el dato de Nombre para continuar.')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
