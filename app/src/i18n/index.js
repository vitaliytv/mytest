/**
 * Конфігурація vue-i18n: перелік підтримуваних локалей, резолв коду локалі й фабрика інстансу.
 * Модуль навмисно не читає ані `localStorage`, ані `navigator` — усі побічні ефекти вибору мови
 * зібрані в `composables/use-locale.js`, тому цей резолв лишається чистою функцією.
 */
import { createI18n } from 'vue-i18n'
import en from './en.js'
import tr from './tr.js'
import uk from './uk.js'

/** Локалі з повним перекладом інтерфейсу; порядок — це й порядок у перемикачі мов. */
export const SUPPORTED_LOCALES = ['uk', 'en', 'tr']

/** Локаль, якою показуємо інтерфейс, коли жодна з бажаних не підтримується. */
export const FALLBACK_LOCALE = 'uk'

/** Каталоги перекладу за кодом локалі. */
export const MESSAGES = { uk, en, tr }

/** Роздільник регіону в BCP 47-тегах (`uk-UA`) і в POSIX-локалях (`uk_UA`). */
const REGION_SEPARATOR = /[-_]/

/**
 * Обирає першу підтримувану локаль зі списку бажаних, зводячи теги на кшталт `uk-UA` до `uk`.
 * @param {Array<string|undefined>} [candidates] - BCP 47-теги за спаданням пріоритету
 * @returns {string} код підтримуваної локалі або {@link FALLBACK_LOCALE}
 */
export function resolveLocale(candidates = []) {
  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue
    const [base] = candidate.toLowerCase().split(REGION_SEPARATOR, 1)
    if (SUPPORTED_LOCALES.includes(base)) return base
  }
  return FALLBACK_LOCALE
}

/**
 * Створює інстанс vue-i18n у Composition-режимі (`legacy: false`).
 * @param {string} [locale] - стартова локаль; нерозпізнана зводиться до {@link FALLBACK_LOCALE}
 * @returns {object} інстанс vue-i18n для `app.use()`
 */
export function createAppI18n(locale = FALLBACK_LOCALE) {
  return createI18n({
    legacy: false,
    locale: resolveLocale([locale]),
    fallbackLocale: FALLBACK_LOCALE,
    messages: MESSAGES
  })
}
