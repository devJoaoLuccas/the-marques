import { fireEvent, render, screen, within } from '@testing-library/react';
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

it('usa a imagem da pessoa e, sem ela, o desenho do app', () => {
  const { container, rerender } = render(<CategoryIcon icon="casal" />);
  const image = () => container.querySelector('img');
  expect(image()?.getAttribute('src')).toBe('/categorias/fotos/casal.webp');
  expect(image()?.alt).toBe('');
  fireEvent.error(image() as HTMLImageElement);
  expect(image()?.getAttribute('src')).toBe('/categorias/casal.svg');
  rerender(<CategoryIcon icon="saude" />);
  expect(image()?.getAttribute('src')).toBe('/categorias/saude.svg');
  rerender(<CategoryIcon icon={null} />);
  expect(image()).toBeNull();
  expect(container.querySelector('svg.icon')).toBeTruthy();
});
