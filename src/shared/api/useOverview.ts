import { useEffect, useState } from 'react'
import { ApiError, requestApi } from './client'
import { overviewSchema } from './schemas'
import type { Overview } from './types'

export function useOverview(userId?: number, invalidate?: () => void) {
  const [data, setData] = useState<Overview>()
  const [error, setError] = useState(false)

  useEffect(() => {
    if (userId === undefined) return
    let controller: AbortController | undefined
    function refresh() {
      controller?.abort()
      const current = new AbortController()
      controller = current
      requestApi('/overview', overviewSchema, { signal: current.signal })
        .then((value) => {
          if (current.signal.aborted) return
          if (value.user.id !== userId) {
            invalidate?.()
            return
          }
          setData(value)
          setError(false)
        })
        .catch((cause: unknown) => {
          if (current.signal.aborted) return
          if (cause instanceof ApiError && cause.status === 401) invalidate?.()
          setError(true)
        })
    }
    refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener('skillsprint:progress', refresh)
    return () => {
      controller?.abort()
      window.removeEventListener('focus', refresh)
      window.removeEventListener('skillsprint:progress', refresh)
    }
  }, [userId, invalidate])

  return { data, error }
}
