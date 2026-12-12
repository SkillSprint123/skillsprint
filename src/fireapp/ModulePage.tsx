import React, { Suspense, lazy, useState } from 'react'

import { useCss } from '../shared/styles/useCss'
import { SectionLoader } from '../shared/ui/section-loader/SectionLoader'
import { loadModule } from './loadModule'
import { ModuleHost } from './ModuleHost'
import { createModuleStyles } from './styles'
import type {
  ModuleBoundaryProps,
  ModuleBoundaryState,
  ModulePageProps,
} from './types'

class ModuleBoundary extends React.Component<
  ModuleBoundaryProps,
  ModuleBoundaryState
> {
  state = { failed: false }

  static getDerivedStateFromError(): ModuleBoundaryState {
    return { failed: true }
  }

  componentDidCatch(error: Error) {
    console.error('SkillSprint: ошибка подключения модуля', error)
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

const lazyHost = (entry: string) =>
  lazy(async () => {
    const module = await loadModule(entry)
    return {
      default: (page: Omit<ModulePageProps, 'entry' | 'disabled'>) => (
        <ModuleHost {...page} module={module} />
      ),
    }
  })

export function ModulePage({ entry, disabled, ...page }: ModulePageProps) {
  const styles = createModuleStyles(useCss())
  const [{ attempt, Host }, setAttempt] = useState(() => ({
    attempt: 0,
    Host: lazyHost(entry),
  }))

  if (disabled) {
    return (
      <section className={styles.panel}>
        <h1>{page.title}</h1>
        {page.nanoId === 'interview' && (
          <p>AI-собеседование отключено конфигурацией.</p>
        )}
        <p className={styles.muted}>Раздел пока недоступен.</p>
      </section>
    )
  }

  const title = (
    <>
      <h1>{page.title}</h1>
      <p className={styles.muted}>{page.description}</p>
    </>
  )
  const loading = (
    <>
      {title}
      <SectionLoader />
    </>
  )
  const error = (
    <>
      {title}
      <div className={styles.panel} role="alert">
        <p>Не удалось открыть раздел. Попробуйте ещё раз.</p>
        <button
          className={styles.button}
          type="button"
          onClick={() =>
            setAttempt(({ attempt }) => ({
              attempt: attempt + 1,
              Host: lazyHost(entry),
            }))
          }
        >
          Попробовать ещё раз
        </button>
      </div>
    </>
  )

  return (
    <section>
      {entry ? (
        <ModuleBoundary key={attempt} fallback={error}>
          <Suspense fallback={loading}>
            <Host {...page} />
          </Suspense>
        </ModuleBoundary>
      ) : (
        <>
          {title}
          <div className={styles.panel} role="status">
            <p>Этот раздел пока не подключён.</p>
          </div>
        </>
      )}
    </section>
  )
}
