import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { initials } from '../../features/auth/storage'
import { PricingLink } from '../../features/plans/PricingLink'
import { ApiError, requestApi } from '../../shared/api/client'
import { trainingGoalSchema } from '../../shared/api/schemas'
import type { ServerUser, TrainingGoal } from '../../shared/api/types'
import { appConfig } from '../../shared/config/config'
import { joinRoute } from '../../shared/routing/paths'
import type { createAccountStyles } from './styles'

const roleNames = {
  frontend: 'Frontend',
  backend: 'Backend',
  fullstack: 'Fullstack',
}
const levelNames = { junior: 'Junior', middle: 'Middle', senior: 'Senior' }

export function ServerAccount({
  user,
  planName,
  error,
  invalidate,
  signOut,
  styles,
}: {
  user: ServerUser
  planName: string
  error: string
  invalidate: () => void
  signOut: () => void | Promise<void>
  styles: ReturnType<typeof createAccountStyles>
}) {
  const [goal, setGoal] = useState<
    TrainingGoal | 'loading' | 'empty' | 'error'
  >('loading')

  useEffect(() => {
    const controller = new AbortController()
    requestApi('/goal', trainingGoalSchema, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setGoal(data)
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        if (cause instanceof ApiError && cause.status === 401) {
          invalidate()
          return
        }
        setGoal(
          cause instanceof ApiError && cause.status === 404 ? 'empty' : 'error',
        )
      })
    return () => controller.abort()
  }, [invalidate])

  const goalPath =
    appConfig.features['learning-plan'] && appConfig.modules['learning-plan']
      ? 'plan'
      : appConfig.features.interview && appConfig.modules.interview
        ? 'interview'
        : undefined

  return (
    <>
      {error && (
        <p className={styles.notice} role="alert">
          {error}
        </p>
      )}
      <div className={styles.layout}>
        <div className={styles.panel}>
          <section
            className={styles.panelHeading}
            aria-labelledby="account-details"
          >
            <h2 id="account-details">Личные данные</h2>
            <p>Имя и почта доступны для просмотра.</p>
            <dl className={styles.details}>
              <div>
                <dt>Имя</dt>
                <dd>{user.name}</dd>
              </div>
              <div>
                <dt>Электронная почта</dt>
                <dd>{user.email || 'Не указана'}</dd>
              </div>
              <div>
                <dt>Часовой пояс</dt>
                <dd>{user.timezone}</dd>
              </div>
            </dl>
          </section>
          <div className={styles.divider} />
          <section
            className={styles.panelHeading}
            aria-labelledby="account-goal"
          >
            <h2 id="account-goal">Твой карьерный маршрут</h2>
            {goal === 'loading' && (
              <p role="status">Загружаем цель подготовки…</p>
            )}
            {goal === 'empty' && <p>Цель подготовки пока не задана.</p>}
            {goal === 'error' && (
              <p role="alert">Не удалось загрузить цель подготовки.</p>
            )}
            {typeof goal === 'object' && (
              <dl className={styles.details}>
                <div>
                  <dt>Направление</dt>
                  <dd>{roleNames[goal.role]}</dd>
                </div>
                <div>
                  <dt>Уровень</dt>
                  <dd>
                    {levelNames[goal.current_level]} →{' '}
                    {levelNames[goal.target_level]}
                  </dd>
                </div>
                <div>
                  <dt>Дата собеседования</dt>
                  <dd>
                    <time dateTime={goal.interview_date}>
                      {goal.interview_date.split('-').reverse().join('.')}
                    </time>
                  </dd>
                </div>
                <div>
                  <dt>Время подготовки</dt>
                  <dd>{goal.daily_minutes} мин в день</dd>
                </div>
              </dl>
            )}
            {goalPath && (
              <Link
                className={styles.goalLink}
                to={joinRoute(appConfig.basePath, goalPath)}
              >
                {goalPath === 'plan'
                  ? 'Открыть план подготовки'
                  : 'Перейти к AI-интервью'}
              </Link>
            )}
          </section>
        </div>
        <aside className={styles.aside}>
          <div className={styles.summary}>
            <span
              className={styles.largeAvatar}
              data-avatar="blue"
              aria-hidden="true"
            >
              {initials(user.name)}
            </span>
            <h2>{user.name}</h2>
            {user.headline && <p>{user.headline}</p>}
          </div>
          <div className={styles.info}>
            <span className={styles.infoIcon} aria-hidden="true">
              ✦
            </span>
            <h2>Твой тариф — {planName}</h2>
            <p>Тариф можно переключить в деморежиме без оплаты.</p>
            <PricingLink>
              Управлять тарифом <span aria-hidden="true">→</span>
            </PricingLink>
          </div>
          <button type="button" className={styles.logout} onClick={signOut}>
            Выйти из аккаунта <span aria-hidden="true">↗</span>
          </button>
        </aside>
      </div>
    </>
  )
}
