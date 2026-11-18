import { lazy } from 'react';
import { createBrowserRouter } from 'react-router';
import { SignInPage } from '../features/auth/SignInPage';
import { AppShell } from '../layouts/AppShell';
import { HomePage } from '../pages/HomePage';
import { StatusPage, RouteErrorPage } from '../pages/StatusPage';
import { paths } from './paths';

const WorkspacePage = lazy(() => import('../features/workspace/WorkspacePage'));

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      {
        errorElement: <RouteErrorPage />,
        children: [
          { index: true, element: <HomePage /> },
          { path: paths.signIn, element: <SignInPage /> },
          { path: paths.workspace, element: <WorkspacePage /> },
          { path: paths.restricted, element: <StatusPage kind="restricted" /> },
          {
            path: paths.unavailable,
            element: <StatusPage kind="unavailable" />,
          },
          { path: paths.notFound, element: <StatusPage kind="notFound" /> },
          { path: '*', element: <StatusPage kind="notFound" /> },
        ],
      },
    ],
  },
]);
