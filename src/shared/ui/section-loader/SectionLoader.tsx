import React from 'react'
import type { PropsWithChildren } from 'react'

import { useCss } from '../../styles/useCss'
import { createSectionLoaderStyles } from './styles'

export function SectionLoader({
  children = 'Загружаем раздел…',
  fullPage = false,
}: PropsWithChildren<{ fullPage?: boolean }>) {
  const styles = createSectionLoaderStyles(useCss())

  return (
    <div
      className={styles.panel}
      role="status"
      data-full-page={fullPage || undefined}
    >
      <span className={styles.indicator} aria-hidden="true" />
      <p className={styles.label}>{children}</p>
    </div>
  )
}
