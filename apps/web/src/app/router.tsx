import { faHouse, faRotateRight } from '@fortawesome/free-solid-svg-icons';
import { createBrowserRouter, Link } from 'react-router';
import { AboutPage } from '../features/ajustes/about-page';
import { SettingsPage } from '../features/ajustes/settings-page';
import { NoticesPage } from '../features/avisos/notices-page';
import { RequireSession, RequireVisitor } from '../features/contas/routes';
import { TodayPage } from '../features/hoje/today-page';
import { FirstModules } from '../features/modulos/first-modules';
import { ModulePage } from '../features/modulos/module-page';
import { MODULES } from '../features/modulos/modules';
import { FirstAvatar } from '../features/perfil/first-avatar';
import { ProfilePage } from '../features/perfil/profile-page';
import { Button } from '../shared/ui/button';
import { FaultScreen } from '../shared/ui/fault-screen';
import { Icon } from '../shared/ui/icon';
import { MorePage, Shell } from './shell';

// As telas de entrada ficam em um arquivo à parte: quem já entrou não precisa baixar a caverna.
const auth = () => import('../features/contas/auth-pages');
const tasks = () => import('../features/tarefas/pages');

function NotFound() {
  return (
    <FaultScreen
      fault="lost"
      title="Página não encontrada"
      text="O endereço pode ter mudado ou ter sido digitado errado."
    >
      <Link className="button button-primary" to="/">
        <Icon icon={faHouse} />
        Ir para Hoje
      </Link>
    </FaultScreen>
  );
}

/** O link recarrega o app inteiro de propósito: o que quebrou pode ter ficado na memória. */
function Crash() {
  return (
    <FaultScreen
      fault="crash"
      title="Algo falhou"
      text="O problema foi nosso. O que você já salvou continua guardado."
    >
      <Button icon={faRotateRight} kind="primary" onClick={() => window.location.reload()}>
        Recarregar o app
      </Button>
      <a className="button button-secondary" href="/">
        <Icon icon={faHouse} />
        Ir para Hoje
      </a>
    </FaultScreen>
  );
}

export const router = createBrowserRouter([
  {
    errorElement: <Crash />,
    HydrateFallback: () => null,
    children: [
      {
        lazy: async () => ({ Component: (await auth()).AuthLayout }),
        children: [
          {
            element: <RequireVisitor />,
            children: [
              { path: 'entrar', lazy: async () => ({ Component: (await auth()).SignInPage }) },
              { path: 'criar-conta', lazy: async () => ({ Component: (await auth()).SignUpPage }) },
            ],
          },
          {
            path: 'confirmar-email',
            lazy: async () => ({ Component: (await auth()).ConfirmEmailPage }),
          },
          {
            path: 'recuperar-senha',
            lazy: async () => ({ Component: (await auth()).ForgotPasswordPage }),
          },
          { path: 'nova-senha', lazy: async () => ({ Component: (await auth()).NewPasswordPage }) },
          {
            path: 'ligar-google',
            lazy: async () => ({ Component: (await auth()).LinkGooglePage }),
          },
        ],
      },
      {
        element: <RequireSession />,
        children: [
          {
            element: <FirstAvatar />,
            children: [
              {
                element: <FirstModules />,
                children: [
                  {
                    element: <Shell />,
                    children: [
                      { index: true, element: <TodayPage /> },
                      {
                        path: 'tarefas',
                        children: [
                          {
                            index: true,
                            lazy: async () => ({ Component: (await tasks()).TasksPage }),
                          },
                          {
                            path: 'projetos',
                            lazy: async () => ({ Component: (await tasks()).ProjectsPage }),
                          },
                          {
                            path: 'projetos/:id',
                            lazy: async () => ({ Component: (await tasks()).ProjectPage }),
                          },
                          {
                            path: 'categorias',
                            lazy: async () => ({ Component: (await tasks()).CategoriesPage }),
                          },
                        ],
                      },
                      ...MODULES.filter(({ id }) => id !== 'tarefas').map((module) => ({
                        path: module.path.slice(1),
                        element: <ModulePage module={module} />,
                      })),
                      { path: 'avisos', element: <NoticesPage /> },
                      { path: 'perfil', element: <ProfilePage /> },
                      { path: 'ajustes', element: <SettingsPage /> },
                      { path: 'sobre', element: <AboutPage /> },
                      { path: 'mais', element: <MorePage /> },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
]);
