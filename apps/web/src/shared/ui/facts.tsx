import type { IconDefinition } from '@fortawesome/free-solid-svg-icons';
import type { ReactNode } from 'react';
import { Icon } from './icon';

export interface Fact {
  icon: IconDefinition;
  name: string;
  value: ReactNode;
  /** Ocupa a linha toda, para textos longos. */
  wide?: boolean;
}

/** Cada informação em um quadro próprio, com o nome em cima do valor. */
export const Facts = ({ facts }: { facts: Fact[] }) => (
  <dl className="facts">
    {facts.map(({ icon, name, value, wide }) => (
      <div key={name} className={wide ? 'is-wide' : undefined}>
        <dt>
          <Icon icon={icon} />
          {name}
        </dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);
