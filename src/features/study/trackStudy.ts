import { ApiError, requestApi } from '../../shared/api/client'
import { studySessionSchema } from '../../shared/api/schemas'
import type { StudyKind, StudyReport } from '../../shared/api/types'

const reportIntervalMs = 30_000
const requestTimeoutMs = 8_000
let closingSession: Promise<void> | undefined

export function trackStudy(kind: StudyKind) {
  let session: Awaited<ReturnType<typeof openSession>> | undefined
  let pending: StudyReport | undefined
  let stopped = false
  let elapsedMs = 0
  let activeSince: number | undefined

  function openSession() {
    return requestApi('/study-sessions', studySessionSchema, {
      method: 'POST',
      data: { kind },
      timeout: requestTimeoutMs,
    })
  }

  function pauseClock() {
    if (activeSince === undefined) return
    elapsedMs += performance.now() - activeSince
    activeSince = undefined
  }

  function syncClock() {
    if (
      stopped ||
      !session ||
      saving ||
      pending ||
      document.hidden ||
      !document.hasFocus()
    ) {
      pauseClock()
    } else {
      activeSince ??= performance.now()
    }
  }

  async function report(completed: boolean): Promise<void> {
    if (!session) return
    if (!pending) {
      const seconds = Math.min(300, Math.floor(elapsedMs / 1000))
      if (!seconds && !completed) return
      pending = {
        sequence: session.last_sequence + 1,
        active_seconds: seconds,
        completed,
      }
      elapsedMs %= 1000
    }
    const sent = pending
    try {
      session = await requestApi(
        `/study-sessions/${session.id}`,
        studySessionSchema,
        {
          method: 'PATCH',
          data: sent,
          adapter: 'fetch',
          fetchOptions: { keepalive: true },
          timeout: requestTimeoutMs,
        },
      )
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 409 &&
        sent.active_seconds
      ) {
        // Go rejects an interval already counted by another tab.
        pending = undefined
        if (completed) await report(true)
        return
      }
      if (
        error instanceof ApiError &&
        error.status < 500 &&
        error.status !== 429
      ) {
        session = undefined
      }
      // Keep the exact payload and sequence for a retry after an uncertain response.
      console.warn('SkillSprint: не удалось сохранить время занятия', error)
      return
    }
    pending = undefined
    if (sent.active_seconds)
      window.dispatchEvent(new Event('skillsprint:progress'))
    if (completed && !sent.completed) await report(true)
  }

  // Finish the previous section before starting another timer in this tab.
  let saving: Promise<void> | undefined = Promise.resolve(closingSession)
    .then(() => (stopped ? undefined : openSession()))
    .then((value) => {
      session = value
    })
    .catch((error: unknown) => {
      console.warn('SkillSprint: не удалось открыть сессию занятия', error)
    })
    .finally(() => {
      saving = undefined
      syncClock()
    })

  const interval = window.setInterval(() => {
    if (saving || !session) return
    pauseClock()
    saving = report(false).finally(() => {
      saving = undefined
      syncClock()
    })
  }, reportIntervalMs)

  async function finish() {
    await report(true)
    if (pending && session) await report(true)
  }

  function stop() {
    if (stopped) return
    stopped = true
    pauseClock()
    window.clearInterval(interval)
    document.removeEventListener('visibilitychange', syncClock)
    window.removeEventListener('focus', syncClock)
    window.removeEventListener('blur', pauseClock)
    window.removeEventListener('pagehide', onPageHide)
    window.removeEventListener('pageshow', syncClock)
    const closing = saving ? saving.then(finish) : finish()
    closingSession = closing
    void closing.finally(() => {
      if (closingSession === closing) closingSession = undefined
    })
  }

  function onPageHide(event: PageTransitionEvent) {
    if (event.persisted) pauseClock()
    else stop()
  }

  document.addEventListener('visibilitychange', syncClock)
  window.addEventListener('focus', syncClock)
  window.addEventListener('blur', pauseClock)
  window.addEventListener('pagehide', onPageHide)
  window.addEventListener('pageshow', syncClock)
  return stop
}
