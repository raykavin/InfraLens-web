import { createBrowserRouter } from 'react-router'
import { AccessPage } from '@/features/access/AccessPage'
import { AccountPage } from '@/features/account/AccountPage'
import { ContainersPage } from '@/features/containers/ContainersPage'
import { AlertsPage } from '@/features/alerts/AlertsPage'
import { AuthGate } from '@/features/auth/AuthGate'
import { LoginPage } from '@/features/auth/LoginPage'
import { RequirePermission } from '@/features/auth/RequirePermission'
import { CredentialDetailPage } from '@/features/credentials/CredentialDetailPage'
import { CredentialsPage } from '@/features/credentials/CredentialsPage'
import { IncidentsPage } from '@/features/incidents/IncidentsPage'
import { DeliveriesPage } from '@/features/notifications/DeliveriesPage'
import { RulesPage } from '@/features/notifications/RulesPage'
import { WebhooksPage } from '@/features/notifications/WebhooksPage'
import { OverviewPage } from '@/features/overview/OverviewPage'
import { ServersPage } from '@/features/servers/ServersPage'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { routerBasename } from '@/lib/basePath'
import { Layout } from './Layout'
import { RouteError } from './RouteError'

// Served at the site root or under a proxy's prefix (lib/basePath).
export const router = createBrowserRouter([
  { path: 'login', element: <LoginPage />, errorElement: <RouteError /> },
  {
    element: (
      <AuthGate>
        <Layout />
      </AuthGate>
    ),
    errorElement: <RouteError />,
    children: [
      { index: true, element: <OverviewPage /> },
      { path: 'servers', element: <ServersPage /> },
      {
        path: 'servers/:id',
        // Charts (recharts) load only with the server page.
        lazy: async () => ({ Component: (await import('@/features/servers/ServerDetailPage')).ServerDetailPage }),
      },
      { path: 'containers', element: <ContainersPage /> },
      {
        path: 'containers/:id',
        lazy: async () => ({ Component: (await import('@/features/containers/ContainerDetailPage')).ContainerDetailPage }),
      },
      {
        path: 'credentials',
        element: (
          <RequirePermission perm="credentials:read">
            <CredentialsPage />
          </RequirePermission>
        ),
      },
      {
        path: 'credentials/:id',
        element: (
          <RequirePermission perm="credentials:read">
            <CredentialDetailPage />
          </RequirePermission>
        ),
      },
      { path: 'alerts', element: <AlertsPage /> },
      { path: 'incidents', element: <IncidentsPage /> },
      {
        path: 'notifications/rules',
        element: (
          <RequirePermission perm="notifications:read">
            <RulesPage />
          </RequirePermission>
        ),
      },
      {
        path: 'notifications/deliveries',
        element: (
          <RequirePermission perm="notifications:read">
            <DeliveriesPage />
          </RequirePermission>
        ),
      },
      {
        path: 'notifications/webhooks',
        element: (
          <RequirePermission perm="notifications:read">
            <WebhooksPage />
          </RequirePermission>
        ),
      },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'account', element: <AccountPage /> },
      {
        path: 'platform',
        // Loaded with the page: most sessions never open it.
        lazy: async () => {
          const { PlatformPage } = await import('@/features/platform/PlatformPage')
          return {
            Component: () => (
              <RequirePermission perm="platform:read">
                <PlatformPage />
              </RequirePermission>
            ),
          }
        },
      },
      {
        path: 'access',
        element: (
          <RequirePermission perm="access:read">
            <AccessPage />
          </RequirePermission>
        ),
      },
    ],
  },
], { basename: routerBasename() })
