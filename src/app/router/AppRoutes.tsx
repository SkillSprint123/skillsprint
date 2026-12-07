import React, { lazy, Suspense } from 'react'
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'

import { SectionLoader } from '../../shared/ui/section-loader/SectionLoader'
import { useAuth } from '../../features/auth/useAuth'
import { AuthProvider } from '../../features/auth/AuthProvider'
import { ServerAuthProvider } from '../../features/auth/ServerAuthProvider'
import { NotFoundPage } from '../../pages/not-found/NotFoundPage'
import { appConfig } from '../../shared/config/config'
import { joinRoute } from '../../shared/routing/paths'
import { sections } from '../../shared/routing/sections'

const AuthPage = lazy(() =>
  import(/* webpackChunkName: 'auth' */ '../../pages/auth/AuthPage').then(
    ({ AuthPage }) => ({ default: AuthPage }),
  ),
)

const AppShell = lazy(() =>
  import(/* webpackChunkName: 'shell' */ '../shell/AppShell').then(
    ({ AppShell }) => ({ default: AppShell }),
  ),
)

const OverviewPage = lazy(() =>
  import(
    /* webpackChunkName: 'overview' */ '../../pages/overview/OverviewPage'
  ).then(({ OverviewPage }) => ({ default: OverviewPage })),
)

const AccountPage = lazy(() =>
  import(
    /* webpackChunkName: 'account' */ '../../pages/account/AccountPage'
  ).then(({ AccountPage }) => ({ default: AccountPage })),
)

const PricingPage = lazy(() =>
  import(
    /* webpackChunkName: 'pricing' */ '../../pages/pricing/PricingPage'
  ).then(({ PricingPage }) => ({ default: PricingPage })),
)

const ModulePage = lazy(() =>
  import(/* webpackChunkName: 'module-page' */ '../../fireapp/ModulePage').then(
    ({ ModulePage }) => ({ default: ModulePage }),
  ),
)

const route = (path: string) => joinRoute(appConfig.basePath, path)
const AccountProvider = appConfig.serverAuth ? ServerAuthProvider : AuthProvider

function ProtectedShell() {
  const { account, server } = useAuth()
  const { pathname, search, hash } = useLocation()

  if (server?.loading)
    return <SectionLoader fullPage>Проверяем вход…</SectionLoader>

  return (server ? server.user : account.signedIn) ? (
    <AppShell />
  ) : (
    <Navigate
      replace
      to={route('login')}
      state={{ from: pathname + search + hash }}
    />
  )
}

export function AppRoutes() {
  return (
    <BrowserRouter>
      <AccountProvider>
        <Suspense
          fallback={
            <SectionLoader fullPage>Загрузка SkillSprint…</SectionLoader>
          }
        >
          <Routes>
            <Route path={route('login')} element={<AuthPage />} />
            <Route path={route('register')} element={<AuthPage />} />
            <Route element={<ProtectedShell />}>
              <Route path={appConfig.basePath} element={<OverviewPage />} />
              <Route path={route('account')} element={<AccountPage />} />
              <Route path={route('pro')} element={<PricingPage />} />
              {sections.map(({ path, nanoId, title, description }) => {
                if (!nanoId) return null
                const basePath = route(path)
                const entry = appConfig.modules[nanoId] || ''
                const interview = nanoId === 'interview'
                return (
                  <Route
                    key={path}
                    path={`${basePath}/*`}
                    element={
                      <ModulePage
                        key={`${nanoId}:${entry}`}
                        nanoId={nanoId}
                        basePath={basePath}
                        entry={entry}
                        title={title}
                        description={description}
                        ownHeading={interview}
                        disabled={interview && !appConfig.features.aiInterview}
                      />
                    }
                  />
                )
              })}
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </Suspense>
      </AccountProvider>
    </BrowserRouter>
  )
}
