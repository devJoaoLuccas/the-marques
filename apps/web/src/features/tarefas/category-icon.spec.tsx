import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { CategoryIcon } from './category-icon';
import { CategoryIconPicker } from './category-icon-picker';
import { CATEGORY_ICON_IDS } from './category-icons';

it('oferece todos os ícones e a opção de ficar sem', async () => {
  const onChoose = vi.fn();
  render(<CategoryIconPicker chosen="casa" onChoose={onChoose} />);
  const options = within(screen.getByRole('group', { name: 'Ícone' })).getAllByRole('button');
  expect(options).toHaveLength(CATEGORY_ICON_IDS.length + 1);
  const pressed = options.filter((option) => option.getAttribute('aria-pressed') === 'true');
  expect(pressed.map(({ textContent }) => textContent)).toEqual(['Casa']);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Carro' }));
  await user.click(screen.getByRole('button', { name: 'Sem ícone' }));
  expect(onChoose.mock.calls).toEqual([['carro'], [null]]);
});

it('não deixa escolher enquanto está desligado', async () => {
  const onChoose = vi.fn();
  render(<CategoryIconPicker chosen={null} disabled onChoose={onChoose} />);
  await userEvent.click(screen.getByRole('button', { name: 'Casal' }));
  expect(onChoose).not.toHaveBeenCalled();
});

it('fica fora da leitura de tela e mostra uma etiqueta quando não há ícone', () => {
  const { container, rerender } = render(<CategoryIcon icon="casal" />);
  expect(container.querySelector('svg.category-icon')?.getAttribute('aria-hidden')).toBe('true');
  rerender(<CategoryIcon icon={null} />);
  expect(container.querySelector('svg.category-icon')).toBeNull();
  expect(container.querySelector('svg.icon')).toBeTruthy();
});
