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
import { EmptyState, useTitle } from '../shared/ui/screen';
import { MorePage, Shell } from './shell';

// As telas de entrada ficam em um arquivo à parte: quem já entrou não precisa baixar a caverna.
const auth = () => import('../features/contas/auth-pages');

function NotFound() {
  useTitle('Página não encontrada');
  return (
    <div className="splash">
      <EmptyState title="Página não encontrada" text="O endereço pode ter mudado.">
        <Link className="button button-primary" to="/">
          Ir para Hoje
        </Link>
      </EmptyState>
    </div>
  );
}

function Crash() {
  useTitle('Algo falhou');
  return (
    <div className="splash">
      <EmptyState title="Algo falhou" text="Recarregue o app. Seus dados salvos continuam seguros.">
        <button
          type="button"
          className="button button-primary"
          onClick={() => window.location.reload()}
        >
          Recarregar
        </button>
      </EmptyState>
    </div>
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
                      ...MODULES.map((module) => ({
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
