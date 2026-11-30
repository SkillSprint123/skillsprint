import React from 'react'
import { createPath, Link, useLocation, type LinkProps } from 'react-router-dom'

import { appConfig } from '../../shared/config/config'
import { joinRoute } from '../../shared/routing/paths'

export function PricingLink(props: Omit<LinkProps, 'to' | 'state'>) {
  const location = useLocation()
  return (
    <Link
      {...props}
      to={joinRoute(appConfig.basePath, 'pro')}
      state={{ from: createPath(location) }}
    />
  )
}
