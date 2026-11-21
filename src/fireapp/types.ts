import type { ComponentType, ReactNode } from 'react'
import type { z } from 'zod'

import type { NanoModule } from '../../packages/contracts/src'
import type { modulePagePropsSchema } from './schemas'

export type BrojsComponent = ComponentType
export type ModulePageProps = z.infer<typeof modulePagePropsSchema>
export type ModuleHostProps = Omit<ModulePageProps, 'entry' | 'disabled'> & {
  module: NanoModule
}
export type ModuleBoundaryProps = { children: ReactNode; fallback: ReactNode }
export type ModuleBoundaryState = { failed: boolean }

export type SystemLoader = {
  import(url: string): Promise<unknown>
  delete(url: string): unknown
}
