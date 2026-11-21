import React, { Suspense } from 'react'
import { BrowserRouter } from 'react-router-dom'

import { StyleScope } from '../shared/styles/StyleScope'
import { AuthProvider } from '../features/auth/AuthProvider'
import { AppRoutes } from './router/AppRoutes'

export default function App() {
  return (
    <StyleScope>
      <BrowserRouter>
        <AuthProvider>
          <Suspense fallback={<p role="status">Загрузка SkillSprint…</p>}>
            <AppRoutes />
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </StyleScope>
  )
}
