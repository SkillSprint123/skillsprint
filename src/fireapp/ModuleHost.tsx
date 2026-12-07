import React, { useEffect, useRef, useState } from 'react'
import {
  createPath,
  matchPath,
  parsePath,
  useLocation,
  useNavigate,
} from 'react-router-dom'

import { assertNanoInstance } from '../../packages/contracts/src'
import type { NanoInstance } from '../../packages/contracts/src'
import { useAuth } from '../features/auth/useAuth'
import { trackStudy } from '../features/study/trackStudy'
import type { StudyKind } from '../shared/api/types'
import { appConfig } from '../shared/config/config'
import { joinRoute } from '../shared/routing/paths'
import { useCss } from '../shared/styles/useCss'
import { SectionLoader } from '../shared/ui/section-loader/SectionLoader'
import { createModuleStyles } from './styles'
import type { ModuleHostProps } from './types'

const studyKinds: Partial<Record<ModuleHostProps['nanoId'], StudyKind>> = {
  'learning-plan': 'theory',
  trainer: 'practice',
  interview: 'interview',
}

async function unmountModule(instance: NanoInstance) {
  try {
    await instance.unmount()
  } catch (error) {
    console.error('SkillSprint: ошибка отключения модуля', error)
  }
}

export function ModuleHost({
  module,
  ownHeading,
  title,
  description,
  basePath,
  nanoId,
}: ModuleHostProps) {
  const styles = createModuleStyles(useCss())
  const {
    account: { profile },
    server,
  } = useAuth()
  const id = server?.user ? String(server.user.id) : profile.id
  const displayName = server?.user?.name ?? profile.displayName
  const studyKind = server?.user ? studyKinds[nanoId] : undefined
  const routeNavigate = useNavigate()
  const location = useLocation()
  const navigate = useRef<(path: string) => void>(routeNavigate)
  navigate.current = (path) => {
    const pricingPath = joinRoute(appConfig.basePath, 'pro')
    if (matchPath(pricingPath, parsePath(path).pathname ?? '')) {
      routeNavigate(path, { state: { from: createPath(location) } })
    } else {
      routeNavigate(path)
    }
  }
  const target = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const [failure, setFailure] = useState<{ error: unknown }>()

  useEffect(() => {
    const parent = target.current
    if (!parent) return
    // A late mount can only touch its own detached container.
    const container = parent.ownerDocument.createElement('div')
    parent.append(container)
    let active = true
    let instance: NanoInstance | undefined
    let stopStudy: ReturnType<typeof trackStudy> | undefined
    setReady(false)

    const mount = async () => {
      try {
        const mounted = await module.mount(container, {
          basePath,
          apiBaseUrl: appConfig.apiBaseUrl,
          user: { id, displayName },
          navigate: (path) => navigate.current(path),
        })
        assertNanoInstance(mounted)
        if (!active) {
          await unmountModule(mounted)
          return
        }
        instance = mounted
        if (studyKind) stopStudy = trackStudy(studyKind)
        setReady(true)
      } catch (error) {
        if (active) setFailure({ error })
      }
    }
    void mount()

    return () => {
      active = false
      stopStudy?.()
      container.remove()
      if (instance) void unmountModule(instance)
    }
  }, [module, basePath, id, displayName, studyKind])

  if (failure) throw failure.error

  return (
    <>
      {(!ownHeading || !ready) && (
        <>
          <h1>{title}</h1>
          <p className={styles.muted}>{description}</p>
        </>
      )}
      {!ready && <SectionLoader />}
      <div ref={target} aria-busy={!ready} />
    </>
  )
}
