import React, { lazy, Suspense } from 'react'

import { StyleScope } from '../shared/styles/StyleScope'
import { SectionLoader } from '../shared/ui/section-loader/SectionLoader'

const AppRoutes = lazy(() =>
  import(/* webpackChunkName: 'routes' */ './router/AppRoutes').then(
    ({ AppRoutes }) => ({ default: AppRoutes }),
  ),
)

export default function App() {
  return (
    <StyleScope>
      <Suspense
        fallback={<SectionLoader fullPage>Загрузка SkillSprint…</SectionLoader>}
      >
        <AppRoutes />
      </Suspense>
    </StyleScope>
  )
}
