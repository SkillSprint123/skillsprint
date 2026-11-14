import React from 'react'
import { BrowserRouter } from 'react-router-dom'

import { StyleScope } from '../shared/styles/StyleScope'
import { AuthProvider } from '../features/auth/AuthProvider'
import { AuthRoutes } from './router/AuthRoutes'

export default function App() {
  return (
    <StyleScope>
      <BrowserRouter>
        <AuthProvider>
          <AuthRoutes />
        </AuthProvider>
      </BrowserRouter>
    </StyleScope>
  )
}
