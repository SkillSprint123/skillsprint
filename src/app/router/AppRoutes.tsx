import React from 'react'
import { Route, Routes } from 'react-router-dom'

import { OverviewPage } from '../../pages/overview/OverviewPage'
import { SectionPage } from '../../pages/section/SectionPage'
import { NotFoundPage } from '../../pages/not-found/NotFoundPage'
import { NanoPage } from '../../pages/nano/NanoPage'
import { AccountPage } from '../../pages/account/AccountPage'
import { PricingPage } from '../../pages/pricing/PricingPage'
import { appConfig } from '../../shared/config/config'
import { joinRoute } from '../../shared/routing/paths'
import { sections } from '../../shared/routing/sections'

export const AppRoutes = () => (
  <Routes>
    <Route path={appConfig.basePath} element={<OverviewPage />} />
    <Route
      path={joinRoute(appConfig.basePath, 'account')}
      element={<AccountPage />}
    />
    <Route
      path={joinRoute(appConfig.basePath, 'pro')}
      element={<PricingPage />}
    />
    {sections
      .filter(({ path }) => path !== 'pro')
      .map(({ path, nanoId, title, description }) => {
        const basePath = joinRoute(appConfig.basePath, path)
        const disabled = path === 'interview' && !appConfig.features.aiInterview
        return (
          <Route
            key={path}
            path={nanoId ? `${basePath}/*` : basePath}
            element={
              nanoId && !disabled ? (
                <NanoPage
                  key={nanoId}
                  nanoId={nanoId}
                  basePath={basePath}
                  title={title}
                  description={description}
                />
              ) : (
                <SectionPage
                  title={title}
                  description={
                    disabled
                      ? 'AI-собеседование отключено конфигурацией.'
                      : description
                  }
                />
              )
            }
          />
        )
      })}
    <Route path="*" element={<NotFoundPage />} />
  </Routes>
)
