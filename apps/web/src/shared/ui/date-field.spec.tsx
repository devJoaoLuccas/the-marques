import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { DateField } from './date-field';

function Form({ start }: { start: string }) {
  const [day, setDay] = useState(start);
  return <DateField label="Dia" value={day} today="2026-12-27" onChange={setDay} />;
}
const open = async (start = '') => {
  render(<Form start={start} />);
  // O jsdom não abre o popover: sem o atributo, o calendário fica visível e aceita o foco.
  document.querySelector('[popover]')?.removeAttribute('popover');
  const user = userEvent.setup();
  const field = screen.getByRole('button', { name: /^Dia / });
  await user.click(field);
  return { user, field };
};
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  // O jsdom não tem popover.
  Object.assign(HTMLElement.prototype, { hidePopover: () => undefined });
});

describe('escolha do dia', () => {
  it('escolhe o mês, o dia e limpa', async () => {
    const { user, field } = await open();
    expect(button('Limpar')).toHaveProperty('disabled', true);
    await user.click(button('Dezembro de 2026'));
    await user.click(button('Próximo ano'));
    await user.click(button('Março de 2027'));
    await user.click(button('5 de março'));
    expect(field.textContent).toBe('sex, 05/03/2027');
    await user.click(button('Limpar'));
    expect(field.textContent).toBe('Sem dia');
    await user.click(field);
    await user.click(button('Hoje'));
    expect(field.textContent).toBe('dom, 27/12/2026');
  });

  it('anda com as setas e troca de mês com Page Down', async () => {
    const { user } = await open('2026-12-31');
    button('31 de dezembro').focus();
    await user.keyboard('{ArrowUp}{ArrowLeft}');
    expect(document.activeElement).toBe(button('23 de dezembro'));
    await user.keyboard('{PageDown}');
    expect(document.activeElement).toBe(button('23 de janeiro'));
    expect(button('Janeiro de 2027')).toBeTruthy();
  });
});
