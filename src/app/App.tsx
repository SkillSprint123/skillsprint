import React, { Suspense } from 'react'
import { BrowserRouter } from 'react-router-dom'

import { StyleScope } from '../shared/styles/StyleScope'
import { SectionLoader } from '../shared/ui/section-loader/SectionLoader'
import { AuthProvider } from '../features/auth/AuthProvider'
import { ServerAuthProvider } from '../features/auth/ServerAuthProvider'
import { appConfig } from '../shared/config/config'
import { AppRoutes } from './router/AppRoutes'

const AccountProvider =
  appConfig.apiBaseUrl === '/api/go' ? ServerAuthProvider : AuthProvider

export default function App() {
  return (
    <StyleScope>
      <BrowserRouter>
        <AccountProvider>
          <Suspense
            fallback={
              <SectionLoader fullPage>Загрузка SkillSprint…</SectionLoader>
            }
          >
            <AppRoutes />
          </Suspense>
        </AccountProvider>
      </BrowserRouter>
    </StyleScope>
  )
}
