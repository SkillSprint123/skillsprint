import React, { Suspense } from 'react'
import { BrowserRouter } from 'react-router-dom'

import { StyleScope } from '../shared/styles/StyleScope'
import { SectionLoader } from '../shared/ui/section-loader/SectionLoader'
import { AuthProvider } from '../features/auth/AuthProvider'
import { AppRoutes } from './router/AppRoutes'

export default function App() {
  return (
    <StyleScope>
      <BrowserRouter>
        <AuthProvider>
          <Suspense
            fallback={
              <SectionLoader fullPage>Загрузка SkillSprint…</SectionLoader>
            }
          >
            <AppRoutes />
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </StyleScope>
  )
}
