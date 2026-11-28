import React, { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { ApiError } from '../../shared/api/client'
import { useAuth } from '../../features/auth/useAuth'
import { returnAfterLogin } from '../../features/auth/storage'
import type { FormSubmitEvent } from '../../features/auth/types'
import { appConfig } from '../../shared/config/config'
import { joinRoute } from '../../shared/routing/paths'
import { appAssets } from '../../shared/assets/icons'
import { useCss } from '../../shared/styles/useCss'
import { createAuthStyles } from './styles'
import { usePageTransition } from '../../shared/motion/usePageTransition'
import { SectionLoader } from '../../shared/ui/section-loader/SectionLoader'

function authenticationError(cause: unknown) {
  if (cause instanceof ApiError) {
    if (cause.status === 401) return 'Неверная почта или пароль.'
    if (cause.status === 409) return 'Эта почта уже зарегистрирована.'
    if (cause.status === 400)
      return 'Проверь почту, пароль и имя (до 100 символов).'
  }
  return 'Не удалось войти. Попробуй ещё раз.'
}

export const AuthPage = () => {
  const styles = createAuthStyles(useCss())
  const location = useLocation()
  const { account, signIn, server } = useAuth()
  const [submitting, setSubmitting] = useState(false)
  const [failure, setFailure] = useState<{ mode: string; message: string }>()
  const [showPassword, setShowPassword] = useState(false)
  const entrance = usePageTransition('auth')
  const register =
    location.pathname === joinRoute(appConfig.basePath, 'register')
  const mode = register ? 'register' : 'login'
  async function submit(event: FormSubmitEvent) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const details = {
      email: String(form.get('email') || ''),
      displayName: register ? String(form.get('displayName') || '') : undefined,
    }
    if (!server) {
      signIn(details)
      return
    }
    if (server.loading || submitting) return
    setFailure(undefined)
    setSubmitting(true)
    try {
      await server.authenticate(mode, {
        ...details,
        password: String(form.get('password') || ''),
      })
    } catch (cause) {
      setFailure({ mode, message: authenticationError(cause) })
    } finally {
      setSubmitting(false)
    }
  }

  if (server?.loading)
    return <SectionLoader fullPage>Проверяем вход…</SectionLoader>

  if (server ? server.user : account.signedIn)
    return (
      <Navigate
        replace
        to={returnAfterLogin(location.state, appConfig.basePath)}
      />
    )
  return (
    <div className={styles.page}>
      <aside className={styles.story}>
        <div className={styles.brand}>
          <span>
            <img src={appAssets.brand} alt="" />
          </span>
          SkillSprint.
        </div>
        <div className={styles.storyCopy}>
          <p className={styles.eyebrow}>ТВОЯ КАРЬЕРА. ТВОЙ ТЕМП.</p>
          <h2>
            Следующая глава
            <br />
            начинается с тебя.
          </h2>
          <p>
            Планируй подготовку, пробуй новое и приходи на собеседование с
            уверенностью.
          </p>
          <div className={styles.steps}>
            <span>
              <b>01</b> Найди свой маршрут
            </span>
            <span>
              <b>02</b> Преврати знания в практику
            </span>
            <span>
              <b>03</b> Замечай, как растёшь
            </span>
          </div>
        </div>
        <p className={styles.storyFooter}>По одному шагу к большой цели.</p>
      </aside>
      <main className={styles.main} ref={entrance}>
        <div className={styles.formWrap}>
          <span className={styles.tag}>Твоё личное пространство</span>
          <div className={styles.heading} key={mode}>
            <h1>{register ? 'Давай знакомиться' : 'С возвращением'}</h1>
            <p className={styles.subtitle}>
              {register
                ? 'Всё для твоего следующего карьерного шага.'
                : 'Твоя подготовка ждёт. Продолжим?'}
            </p>
          </div>
          <div
            className={styles.tabs}
            data-mode={mode}
            aria-label="Вход и регистрация"
          >
            <Link
              to={joinRoute(appConfig.basePath, 'login')}
              state={location.state}
              aria-current={!register ? 'page' : undefined}
            >
              Вход
            </Link>
            <Link
              to={joinRoute(appConfig.basePath, 'register')}
              state={location.state}
              aria-current={register ? 'page' : undefined}
            >
              Регистрация
            </Link>
          </div>
          <form noValidate={!server} onSubmit={submit} className={styles.form}>
            <div
              className={styles.nameReveal}
              data-open={register}
              aria-hidden={!register}
            >
              <div>
                <label className={styles.field}>
                  Как к тебе обращаться
                  <input
                    name="displayName"
                    autoComplete="name"
                    placeholder="Твоё имя"
                    disabled={!register}
                    maxLength={server ? 100 : undefined}
                  />
                </label>
              </div>
            </div>
            <label className={styles.field}>
              Электронная почта
              <input
                name="email"
                type="email"
                autoComplete="username"
                placeholder="you@example.com"
                required={Boolean(server)}
              />
            </label>
            <label className={styles.field} htmlFor="account-password">
              Пароль
            </label>
            <div className={styles.password}>
              <input
                id="account-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={register ? 'new-password' : 'current-password'}
                placeholder={
                  server ? 'Введи пароль' : 'Любой пароль или оставь пустым'
                }
                required={Boolean(server)}
                minLength={server && register ? 8 : undefined}
              />
              <button
                type="button"
                aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? 'Скрыть' : 'Показать'}
              </button>
            </div>
            <p className={styles.hint}>
              {server && register
                ? 'Пароль должен содержать минимум 8 символов.'
                : 'Вход сохранится в этом браузере.'}
            </p>
            {failure?.mode === mode ? (
              <p className={styles.error} role="alert">
                {failure.message}
              </p>
            ) : (
              server?.error && (
                <p className={styles.error} role="alert">
                  {server.error}
                </p>
              )
            )}
            <button
              className={styles.submit}
              type="submit"
              disabled={submitting}
            >
              {submitting
                ? 'Подождите…'
                : register
                  ? 'Создать аккаунт'
                  : 'Войти'}
              <span aria-hidden="true">→</span>
            </button>
          </form>
          {!server && (
            <div className={styles.demoNote}>
              <span aria-hidden="true">✦</span>
              <div>
                <strong>Быстрый вход включён</strong>
                <p>
                  Можно войти с любыми данными или оставить поля пустыми. Пароль
                  не сохраняется.
                </p>
              </div>
            </div>
          )}
        </div>
        <footer className={styles.footer}>
          SkillSprint · В своём темпе. К своей цели.
        </footer>
      </main>
    </div>
  )
}
