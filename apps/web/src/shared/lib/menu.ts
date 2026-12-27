import { useState } from 'react';

const KEY = 'marques:menu';

/** Se o menu lateral está recolhido. Vale só neste aparelho. */
export function useMenuCollapsed(): [boolean, () => void] {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(KEY) === 'recolhido');
  const toggle = () => {
    localStorage.setItem(KEY, collapsed ? 'aberto' : 'recolhido');
    setCollapsed(!collapsed);
  };
  return [collapsed, toggle];
}
