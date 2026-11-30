import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, requestApi } from './client'
import { overviewSchema, taskCompletionSchema } from './schemas'
import type { Overview } from './types'

export function useOverview(userId?: number, invalidate?: () => void) {
  const [data, setData] = useState<Overview>()
  const [error, setError] = useState(false)
  const [savingTask, setSavingTask] = useState(false)
  const [taskError, setTaskError] = useState(false)
  const overviewRequest = useRef<AbortController>()
  const taskRequest = useRef<AbortController>()

  const refresh = useCallback(async () => {
    if (userId === undefined) return
    overviewRequest.current?.abort()
    const controller = new AbortController()
    overviewRequest.current = controller
    const { signal } = controller
    try {
      const value = await requestApi('/overview', overviewSchema, { signal })
      if (signal.aborted) return
      if (value.user.id !== userId) {
        invalidate?.()
        return
      }
      setData(value)
      setError(false)
    } catch (cause) {
      if (signal.aborted) return
      if (cause instanceof ApiError && cause.status === 401) invalidate?.()
      setError(true)
    }
  }, [userId, invalidate])

  useEffect(() => {
    if (userId === undefined) return
    const refreshWhenIdle = () => {
      if (!taskRequest.current) void refresh()
    }
    refreshWhenIdle()
    window.addEventListener('focus', refreshWhenIdle)
    window.addEventListener('skillsprint:progress', refreshWhenIdle)
    return () => {
      overviewRequest.current?.abort()
      taskRequest.current?.abort()
      taskRequest.current = undefined
      window.removeEventListener('focus', refreshWhenIdle)
      window.removeEventListener('skillsprint:progress', refreshWhenIdle)
    }
  }, [userId, refresh])

  async function completeTask(id: number, completed: boolean) {
    if (userId === undefined || taskRequest.current) return
    const controller = new AbortController()
    const { signal } = controller
    taskRequest.current = controller
    setSavingTask(true)
    setTaskError(false)
    try {
      await requestApi(`/plan/tasks/${id}`, taskCompletionSchema, {
        method: 'PATCH',
        data: { completed },
        signal,
      })
      if (!signal.aborted) await refresh()
    } catch (cause) {
      if (signal.aborted) return
      if (cause instanceof ApiError && cause.status === 401) {
        invalidate?.()
        return
      }
      setTaskError(true)
    } finally {
      if (!signal.aborted) {
        taskRequest.current = undefined
        setSavingTask(false)
      }
    }
  }

  return {
    data: data?.user.id === userId ? data : undefined,
    error,
    savingTask,
    taskError,
    completeTask,
  }
}
