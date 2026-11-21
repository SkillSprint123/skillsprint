import React from 'react'
import { createRoot } from 'react-dom/client'

import type { BrojsComponent } from './types'

let root: ReturnType<typeof createRoot> | undefined

export const mount = (
  Component: BrojsComponent,
  element: HTMLElement | null = document.getElementById('app'),
) => {
  if (!element) throw new Error('SkillSprint: контейнер подключения не найден')
  root?.unmount()
  root = createRoot(element)
  root.render(<Component />)

  if (module.hot) {
    module.hot.accept('../app/App', () => {
      root?.render(<Component />)
    })
  }
}

export const unmount = () => {
  root?.unmount()
  root = undefined
}
