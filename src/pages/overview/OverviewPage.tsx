import React from 'react'
import { Link, useOutletContext } from 'react-router-dom'

import { appConfig } from '../../shared/config/config'
import { joinRoute } from '../../shared/routing/paths'
import { sections } from '../../shared/routing/sections'
import { sectionIcons } from '../../shared/assets/icons'
import { plans, formatPrice } from '../../features/plans/catalog'
import { PricingLink } from '../../features/plans/PricingLink'
import { useAuth } from '../../features/auth/useAuth'
import { useCss } from '../../shared/styles/useCss'
import type { useOverview } from '../../shared/api/useOverview'
import { createOverviewStyles } from './styles'

export const OverviewPage = () => {
  const styles = createOverviewStyles(useCss())
  const { account } = useAuth()
  const overview = useOutletContext<
    ReturnType<typeof useOverview> | undefined
  >()
  const plan = overview?.data?.plan
  const progress = overview?.data?.progress.summary
  const { interview, 'learning-plan': learningPlan } = appConfig.features
  return (
    <section className={styles.overview} aria-labelledby="overview-title">
      <div className={styles.hero}>
        <div className={styles.heroCopy}>
          <span className={styles.eyebrow}>
            <span aria-hidden="true">✦</span> Твоя карьера. Твой темп.
          </span>
          <h1 id="overview-title" className={styles.title}>
            Уверенность
            <br />
            приходит <span>с практикой.</span>
          </h1>
          <p className={styles.subtitle}>
            Маленькие шаги сегодня — большие возможности завтра.
            <br />
            Подготовься к собеседованию, на котором будешь собой.
          </p>
          {(interview || learningPlan) && (
            <div className={styles.heroActions}>
              <Link
                className={styles.primaryAction}
                to={joinRoute(
                  appConfig.basePath,
                  interview ? 'interview' : 'plan',
                )}
              >
                {interview ? 'Попробовать AI-интервью' : 'Составить план'}
                <span aria-hidden="true">↗</span>
              </Link>
              {interview && learningPlan && (
                <Link
                  className={styles.secondaryAction}
                  to={joinRoute(appConfig.basePath, 'plan')}
                >
                  Сначала составлю план <span aria-hidden="true">→</span>
                </Link>
              )}
            </div>
          )}
        </div>
        <div className={styles.illustration} aria-hidden="true">
          <div className={styles.orbit} />
          <span className={styles.sparkle}>✦</span>
          <span className={styles.smallSparkle}>✦</span>
          <div className={styles.practiceCard}>
            <div className={styles.practiceHeader}>
              <span className={styles.practiceIcon}>✦</span>
              <span>ПРАКТИКА С AI</span>
              <span className={styles.practiceDots}>•••</span>
            </div>
            <p className={styles.practiceQuestion}>
              Расскажи о проекте,
              <br />
              которым ты гордишься.
            </p>
            <div className={styles.waveform}>
              {Array.from({ length: 25 }, (_, index) => (
                <span key={index} />
              ))}
            </div>
            <div className={styles.practiceFooter}>
              Здесь можно пробовать и ошибаться
            </div>
          </div>
          <div className={styles.floatingNote}>
            <span>✓</span> С каждым ответом увереннее
          </div>
        </div>
      </div>
      {overview?.error && (
        <p role="status">Не удалось обновить данные подготовки.</p>
      )}
      {plan && progress && (
        <section className={styles.summary} aria-labelledby="preparation-title">
          <h2 id="preparation-title">Твоя подготовка</h2>
          <dl className={styles.summaryMetrics}>
            <div className={styles.summaryMetric} data-metric="plan">
              <dt>
                <span className={styles.metricIcon} aria-hidden="true">
                  <span className={styles.icon(sectionIcons.plan)} />
                </span>
                План подготовки
              </dt>
              <dd>
                <p className={styles.metricValue}>
                  {plan.completed_tasks} <span>из {plan.total_tasks}</span>
                </p>
                <p>Заданий выполнено</p>
                {plan.total_tasks > 0 && (
                  <progress
                    className={styles.planProgress}
                    aria-label="Выполнение плана"
                    value={plan.completed_tasks}
                    max={plan.total_tasks}
                  />
                )}
              </dd>
            </div>
            <div className={styles.summaryMetric} data-metric="trainer">
              <dt>
                <span className={styles.metricIcon} aria-hidden="true">
                  <span className={styles.icon(sectionIcons.trainer)} />
                </span>
                Попытки в тренажёре
              </dt>
              <dd>
                <p className={styles.metricValue}>{progress.total_attempts}</p>
                {progress.total_attempts > 0 && (
                  <p>
                    <strong>{Math.round(progress.accuracy_percent)}%</strong>{' '}
                    правильных ответов
                  </p>
                )}
              </dd>
            </div>
            <div className={styles.summaryMetric} data-metric="interview">
              <dt>
                <span className={styles.metricIcon} aria-hidden="true">
                  <span className={styles.icon(sectionIcons.interview)} />
                </span>
                Дата собеседования
              </dt>
              <dd>
                {plan.goal ? (
                  <p className={styles.metricValue}>
                    <time dateTime={plan.goal.interview_date}>
                      {plan.goal.interview_date.split('-').reverse().join('.')}
                    </time>
                  </p>
                ) : (
                  <>
                    <p className={styles.emptyMetric}>Дата не задана</p>
                    <Link
                      className={styles.goalLink}
                      to={joinRoute(appConfig.basePath, 'interview')}
                    >
                      Задать цель для интервью <span aria-hidden="true">→</span>
                    </Link>
                  </>
                )}
              </dd>
            </div>
          </dl>
          {plan.goal && plan.today.length > 0 && (
            <div className={styles.today}>
              <h3>Задания на сегодня</h3>
              <ul>
                {plan.today.map(({ id, title, completed }) => (
                  <li key={id}>
                    <label
                      className={styles.taskRow}
                      data-saving={overview?.savingTask}
                    >
                      <input
                        className={styles.taskCheckbox}
                        type="checkbox"
                        checked={completed}
                        aria-disabled={overview?.savingTask}
                        onChange={(event) =>
                          void overview?.completeTask(id, event.target.checked)
                        }
                      />
                      {completed ? <del>{title}</del> : <span>{title}</span>}
                    </label>
                  </li>
                ))}
              </ul>
              {overview?.taskError && (
                <p role="status">
                  Не удалось сохранить отметку. Попробуй ещё раз.
                </p>
              )}
            </div>
          )}
        </section>
      )}
      <div className={styles.sectionHeading}>
        <div>
          <p className={styles.sectionEyebrow}>ОТ ПЛАНА К РЕЗУЛЬТАТУ</p>
          <h2>Выбери свой следующий шаг</h2>
        </div>
        <span className={styles.sectionNote}>
          Всё для подготовки — в одном месте
        </span>
      </div>
      <div className={styles.cards}>
        {sections.map(({ path, title, description }, index) =>
          path === 'pro' ? null : (
            <Link
              key={path}
              to={joinRoute(appConfig.basePath, path)}
              className={styles.card}
              data-section={path}
            >
              <div className={styles.cardTop}>
                <span className={styles.cardIcon}>
                  <span
                    className={styles.icon(sectionIcons[path])}
                    aria-hidden="true"
                  />
                </span>
                <span className={styles.cardNumber} aria-hidden="true">
                  0{index + 1}
                </span>
              </div>
              <h3>{title}</h3>
              <p>{description}</p>
              <span className={styles.cardAction}>
                Открыть раздел <span aria-hidden="true">↗</span>
              </span>
            </Link>
          ),
        )}
      </div>
      {account.plan === 'free' && (
        <PricingLink className={styles.proBanner}>
          <span className={styles.proSymbol} aria-hidden="true">
            ✦
          </span>
          <div>
            <h2>
              Твоя подготовка может больше <span>PRO</span>
            </h2>
            <p>Три тарифа — от первого шага до больших амбиций.</p>
            <div className={styles.proPrices}>
              {plans.map((plan) => (
                <span key={plan.id}>
                  {plan.name}{' '}
                  <b>
                    {formatPrice(plan.price)}
                    {plan.price > 0 ? '/мес.' : ''}
                  </b>
                </span>
              ))}
            </div>
          </div>
          <span className={styles.proAction}>
            Выбрать тариф <span aria-hidden="true">→</span>
          </span>
        </PricingLink>
      )}
    </section>
  )
}
