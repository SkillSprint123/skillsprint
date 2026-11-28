import { reducedMotion } from '../../motion/styles'
import { panelStyles } from '../../styles/panel'
import { tokens } from '../../styles/tokens'
import type { CssFunction } from '../../styles/types'

export const createSectionLoaderStyles = (css: CssFunction) => {
  css({
    '@keyframes skillsprint-section-loader-spin': {
      to: { transform: 'rotate(360deg)' },
    },
  })

  return {
    panel: css({
      ...panelStyles,
      display: 'grid',
      placeContent: 'center',
      justifyItems: 'center',
      gap: '12px',
      minHeight: '168px',
      textAlign: 'center',
      [tokens.mobile]: { minHeight: '144px' },
      '&[data-full-page]': {
        boxSizing: 'border-box',
        minHeight: '100dvh',
        background: tokens.colors.background,
        border: 'none',
        borderRadius: 0,
        fontFamily: tokens.fontFamily,
      },
    }),
    indicator: css({
      display: 'grid',
      placeItems: 'center',
      width: '52px',
      height: '52px',
      background: tokens.colors.active,
      borderRadius: '14px',
      '&::before': {
        content: '""',
        width: '26px',
        height: '26px',
        border: `2px solid ${tokens.colors.border}`,
        borderTopColor: tokens.colors.accent,
        borderRightColor: tokens.colors.accent,
        borderRadius: '50%',
        animation: 'skillsprint-section-loader-spin 850ms linear infinite',
        [reducedMotion]: { animation: 'none' },
      },
    }),
    label: css({
      margin: 0,
      color: tokens.colors.text,
      fontSize: '13px',
      fontWeight: 550,
      lineHeight: '20px',
    }),
  }
}
