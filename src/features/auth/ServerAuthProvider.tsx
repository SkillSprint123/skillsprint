import React, { useCallback, useEffect, useState } from 'react'
import { z } from 'zod'
import { ApiError, requestApi } from '../../shared/api/client'
import { serverUserSchema } from '../../shared/api/schemas'
import type { ServerUser } from '../../shared/api/types'
import { appConfig } from '../../shared/config/config'
import { planIdSchema } from '../plans/schemas'
import type { PlanId } from '../plans/types'
import { AuthContext } from './context'
import { createAccount } from './storage'
import type { AuthProviderProps, Credentials } from './types'

const planStorageKey = (userId: number) =>
  `skillsprint.server-plan.v1:${appConfig.apiBaseUrl}:${userId}`

function readPlan(userId: number): PlanId {
  try {
    const saved = planIdSchema.safeParse(
      localStorage.getItem(planStorageKey(userId)),
    )
    return saved.success ? saved.data : 'free'
  } catch {
    return 'free'
  }
}

export function ServerAuthProvider({ children }: AuthProviderProps) {
  const [account] = useState(createAccount)
  const [session, setSession] = useState<{
    user: ServerUser
    plan: PlanId
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const invalidate = useCallback(() => setSession(null), [])
  const setUser = useCallback((user: ServerUser) => {
    setSession({ user, plan: readPlan(user.id) })
  }, [])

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
  }, [setUser])

  async function authenticate(
    mode: 'login' | 'register',
    { email, password, displayName }: Credentials,
  ) {
    setError('')
    setUser(
      await requestApi('/auth/' + mode, serverUserSchema, {
        method: 'POST',
        data: {
          email,
          password,
          display_name: mode === 'register' ? displayName : undefined,
        },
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

  function choosePlan(plan: PlanId) {
    if (!session) return false
    setSession((current) =>
      current?.user.id === session.user.id ? { ...current, plan } : current,
    )
    try {
      localStorage.setItem(planStorageKey(session.user.id), plan)
      return true
    } catch {
      return false
    }
  }

  return (
    <AuthContext.Provider
      value={{
        account: session ? { ...account, plan: session.plan } : account,
        storageError: false,
        signIn: () => undefined,
        signOut,
        updateProfile: () => false,
        choosePlan,
        server: {
          user: session?.user ?? null,
          loading,
          error,
          authenticate,
          invalidate,
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
