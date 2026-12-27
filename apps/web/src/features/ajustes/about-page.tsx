import { Panel, Screen } from '../../shared/ui/screen';
import { useConfig } from '../contas/session';

export function AboutPage() {
  const { data } = useConfig();
  return (
    <Screen title="Sobre" subtitle={data ? `Versão ${data.version}` : ''}>
      <Panel title="Seus dados">
        <p>
          O que você escreve e o que identifica você são gravados cifrados, com uma chave só da sua
          conta. Uma cópia do banco de dados, sozinha, não mostra nada disso.
        </p>
      </Panel>
      <Panel title="Créditos">
        <p>
          Ícones do{' '}
          <a href="https://fontawesome.com" rel="noreferrer" target="_blank">
            Font Awesome Free
          </a>
          , com licença CC BY 4.0. Fontes Anton, Barlow e JetBrains Mono, com licença SIL OFL 1.1.
        </p>
      </Panel>
    </Screen>
  );
}
