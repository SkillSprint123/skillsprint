import React, { Suspense, useEffect, useId, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'

import { useCss } from '../../shared/styles/useCss'
import { appConfig } from '../../shared/config/config'
import { joinRoute } from '../../shared/routing/paths'
import { sections } from '../../shared/routing/sections'
import { createShellStyles } from './styles'
import { sectionIcons, appAssets } from '../../shared/assets/icons'
import { useAuth } from '../../features/auth/useAuth'
import { getPlan } from '../../features/plans/catalog'
import { PricingLink } from '../../features/plans/PricingLink'
import { useOverview } from '../../shared/api/useOverview'
import { initials } from '../../features/auth/storage'
import { usePageTransition } from '../../shared/motion/usePageTransition'
import { SectionLoader } from '../../shared/ui/section-loader/SectionLoader'

export const AppShell = () => {
  const styles = createShellStyles(useCss())
  const location = useLocation()
  const { pathname, hash } = location
  const pageTransition = usePageTransition(pathname)
  const [menuOpen, setMenuOpen] = useState(false)
  const sidebarRef = useRef<HTMLElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0)
  }, [pathname, hash])
  useEffect(() => {
    setMenuOpen(false)
  }, [location])
  useEffect(() => {
    if (!menuOpen) return

    const closeOnOutsidePress = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !sidebarRef.current?.contains(event.target)
      )
        setMenuOpen(false)
    }

    document.addEventListener('pointerdown', closeOnOutsidePress)
    return () =>
      document.removeEventListener('pointerdown', closeOnOutsidePress)
  }, [menuOpen])

  const closeMenu = () => {
    setMenuOpen(false)
    menuButtonRef.current?.focus()
  }
  const closeMenuOnNavigation = (
    event: React.MouseEvent<HTMLAnchorElement>,
  ) => {
    if (
      menuOpen &&
      event.button === 0 &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey
    )
      closeMenu()
  }
  const { account, storageError, server } = useAuth()
  const planBadgeId = useId()
  const plan = getPlan(account.plan)
  const overview = useOverview(server?.user?.id, server?.invalidate)
  const name = server?.user?.name ?? account.profile.displayName
  const days = overview.data?.progress.summary.streak_days
  const streak = days
    ? `${days} ${{ one: 'день', few: 'дня', many: 'дней', other: 'дня', two: 'дня', zero: 'дней' }[new Intl.PluralRules('ru').select(days)]} подряд`
    : server && days === undefined
      ? 'Серия —'
      : 'Начни сегодня'
  const currentSection = sections.find(({ path }) => {
    const route = joinRoute(appConfig.basePath, path)
    return pathname === route || pathname.startsWith(`${route}/`)
  })
  const isOverview =
    pathname === appConfig.basePath ||
    pathname === `${appConfig.basePath.replace(/\/$/, '')}/`
  const caption = isOverview
    ? 'Обзор'
    : pathname === joinRoute(appConfig.basePath, 'account')
      ? 'Мой аккаунт'
      : currentSection?.caption || currentSection?.title || 'SkillSprint'
  const today = new Date()
  const date = new Intl.DateTimeFormat('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(today)
  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#skillsprint-content">
        Перейти к содержимому
      </a>
      <aside
        ref={sidebarRef}
        className={styles.sidebar}
        onKeyDown={(event) => {
          if (menuOpen && event.key === 'Escape') {
            event.preventDefault()
            closeMenu()
          }
        }}
        onBlur={(event) => {
          if (
            menuOpen &&
            event.relatedTarget &&
            !event.currentTarget.contains(event.relatedTarget)
          )
            setMenuOpen(false)
        }}
      >
        <div className={styles.sidebarHeader}>
          <Link
            to={appConfig.basePath}
            className={styles.brand}
            aria-label="SkillSprint — обзор"
            onClick={closeMenuOnNavigation}
          >
            <span className={styles.brandMark}>
              <img src={appAssets.brand} alt="" />
            </span>
            <span>
              SkillSprint<span className={styles.brandDot}>.</span>
            </span>
          </Link>
          <button
            ref={menuButtonRef}
            type="button"
            className={styles.menuButton}
            aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
            aria-expanded={menuOpen}
            aria-controls={menuId}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span aria-hidden="true" className={styles.menuIcon} />
          </button>
        </div>
        <div id={menuId} className={styles.sidebarMenu} data-open={menuOpen}>
          <p className={styles.navLabel}>ТВОЁ ПРОСТРАНСТВО</p>
          <nav aria-label="Разделы SkillSprint" className={styles.navigation}>
            <NavLink
              to={appConfig.basePath}
              end
              className={styles.link}
              onClick={closeMenuOnNavigation}
            >
              <span className={styles.iconSlot} aria-hidden="true">
                <span className={styles.icon(appAssets.overview)} />
              </span>
              Обзор
            </NavLink>
            {sections.map(({ path, title, navigationTitle }) =>
              path === 'pro' ? null : (
                <NavLink
                  key={path}
                  to={joinRoute(appConfig.basePath, path)}
                  className={styles.link}
                  onClick={closeMenuOnNavigation}
                >
                  <span className={styles.iconSlot} aria-hidden="true">
                    <span className={styles.icon(sectionIcons[path])} />
                  </span>
                  {navigationTitle || title}
                </NavLink>
              ),
            )}
          </nav>
          <div className={styles.sidebarBottom}>
            <div className={styles.reminder}>
              <span className={styles.iconSlot} aria-hidden="true">
                <img src={appAssets.reminder} alt="" />
              </span>
              <p>
                По одному шагу
                <br />к большой цели.
              </p>
              <span className={styles.reminderCaption}>
                Всё получится. Просто начни.
              </span>
            </div>
            <NavLink
              to={joinRoute(appConfig.basePath, 'account')}
              className={styles.profile}
              aria-label="Открыть аккаунт"
              aria-describedby={planBadgeId}
              onClick={closeMenuOnNavigation}
            >
              <span
                className={styles.avatar}
                data-avatar={account.profile.avatar}
                aria-hidden="true"
              >
                {initials(name)}
              </span>
              <span
                id={planBadgeId}
                className={styles.profilePlan}
                data-plan={plan.id}
              >
                {plan.name}
              </span>
              <div className={styles.profileDetails}>
                <p className={styles.profileName}>{name}</p>
                <p className={styles.profileDescription}>Мой аккаунт</p>
              </div>
              <span className={styles.profileArrow} aria-hidden="true">
                ›
              </span>
            </NavLink>
          </div>
        </div>
      </aside>
      <div className={styles.workspace}>
        <header className={styles.topBar}>
          <p className={styles.breadcrumb}>
            <span>Моё пространство</span>
            <span aria-hidden="true">/</span>
            {caption}
          </p>
          <div className={styles.topBarMeta}>
            <time
              dateTime={`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`}
              className={styles.date}
            >
              {date.charAt(0).toUpperCase() + date.slice(1)}
            </time>
            <span className={styles.streak}>
              <span className={styles.streakIcon} aria-hidden="true">
                <img src={appAssets.streak} alt="" />
              </span>
              {streak}
            </span>
          </div>
        </header>
        <main
          ref={pageTransition}
          id="skillsprint-content"
          className={styles.content}
          tabIndex={-1}
        >
          {storageError &&
            pathname !== joinRoute(appConfig.basePath, 'account') && (
              <p className={styles.storageNotice} role="status">
                Не удалось сохранить данные в браузере. Вход действует только в
                текущей вкладке.
              </p>
            )}
          <Suspense
            fallback={<SectionLoader>Загрузка страницы…</SectionLoader>}
          >
            <Outlet context={overview} />
          </Suspense>
        </main>
        <footer className={styles.footer}>
          <p>В своём темпе. К своей цели.</p>
          <div className={styles.footerMeta}>
            {(plan.id === 'free' || currentSection?.path === 'plan') &&
              currentSection?.path !== 'pro' && (
                <PricingLink>
                  {plan.id === 'free' ? 'Тарифы' : 'Управлять тарифом'}
                </PricingLink>
              )}
            <span>Версия {appConfig.version}</span>
          </div>
        </footer>
      </div>
    </div>
  )
}
