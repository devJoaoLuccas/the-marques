import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { useState } from 'react';
import { Icon } from './icon';

export const PAGE_SIZE = 10;

/** Divide uma lista em páginas. Se a última página some, volta para a que ficou no fim. */
export function usePages(total: number) {
  const [asked, setPage] = useState(0);
  const page = Math.min(asked, Math.max(0, Math.ceil(total / PAGE_SIZE) - 1));
  const start = page * PAGE_SIZE;
  return {
    page,
    start,
    end: start + PAGE_SIZE,
    setPage,
    /** Vai para a página onde esse item está. */
    show: (index: number) => setPage(Math.floor(index / PAGE_SIZE)),
  };
}

interface Props {
  /** O que está em páginas, como "itens". */
  label: string;
  total: number;
  pages: ReturnType<typeof usePages>;
}

/** Só aparece quando há mais de uma página. */
export function Pager({ label, total, pages: { page, start, end, setPage } }: Props) {
  if (total <= PAGE_SIZE) return null;
  const step = (name: string, icon: typeof faChevronLeft, to: number) => {
    const blocked = to < 0 || to * PAGE_SIZE >= total;
    return (
      <button
        type="button"
        className="icon-button"
        aria-label={name}
        // Com `disabled`, o foco se perderia ao chegar na última página.
        aria-disabled={blocked}
        onClick={() => {
          if (!blocked) setPage(to);
        }}
      >
        <Icon icon={icon} />
      </button>
    );
  };
  return (
    <nav className="pager" aria-label={`Páginas de ${label}`}>
      {step('Página anterior', faChevronLeft, page - 1)}
      <span role="status">
        {start + 1} a {Math.min(end, total)} de {total}
      </span>
      {step('Próxima página', faChevronRight, page + 1)}
    </nav>
  );
}
