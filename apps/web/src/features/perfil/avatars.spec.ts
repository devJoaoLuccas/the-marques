import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { AVATAR_IDS } from './avatars';

it.each(AVATAR_IDS)('%s tem um desenho', (id) => {
  expect(existsSync(`public/avatares/${id}.svg`)).toBe(true);
});
