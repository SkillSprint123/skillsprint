import React, { useCallback, useEffect, useState } from 'react'
import { z } from 'zod'
import { ApiError, requestApi } from '../../shared/api/client'
import { serverUserSchema } from '../../shared/api/schemas'
import type { ServerUser } from '../../shared/api/types'
import { AuthContext } from './context'
import { createAccount } from './storage'
import type { AuthProviderProps, Credentials } from './types'

export function ServerAuthProvider({ children }: AuthProviderProps) {
  const [account] = useState(createAccount)
  const [user, setUser] = useState<ServerUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const invalidate = useCallback(() => setUser(null), [])

  useEffect(() => {
    const controller = new AbortController()
    requestApi('/me', serverUserSchema, { signal: controller.signal })
      .then((profile) => {
        if (!controller.signal.aborted) setUser(profile)
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        if (!(cause instanceof ApiError && cause.status === 401)) {
          setError('Не удалось восстановить сессию. Попробуй войти снова.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  async function authenticate(
    mode: 'login' | 'register',
    { email, password, displayName }: Credentials,
  ) {
    setError('')
    setUser(
      await requestApi('/auth/' + mode, serverUserSchema, {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          display_name: mode === 'register' ? displayName : undefined,
        }),
      }),
    )
  }

  async function signOut() {
    setError('')
    try {
      await requestApi('/auth/session', z.undefined(), { method: 'DELETE' })
      invalidate()
    } catch {
      setError('Не удалось выйти. Попробуй ещё раз.')
    }
  }

  return (
    <AuthContext.Provider
      value={{
        account,
        storageError: false,
        signIn: () => undefined,
        signOut,
        updateProfile: () => false,
        choosePlan: () => false,
        server: { user, loading, error, authenticate, invalidate },
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
