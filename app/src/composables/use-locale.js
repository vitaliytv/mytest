/**
 * Мова інтерфейсу: детекція стартової локалі, збереження вибору між запусками й синхронізація
 * мовного пакета Quasar з активною локаллю vue-i18n.
 *
 * Пакет Quasar перемикається окремо від vue-i18n навмисно: тексти вбудованих компонентів
 * (кнопки діалогів, підписи таблиць) живуть не в наших каталогах, і без `Lang.set` лишались би
 * англійськими при будь-якій обраній мові.
 */
import { Lang } from 'quasar'
import langEnUs from 'quasar/lang/en-US'
import langTr from 'quasar/lang/tr'
import langUk from 'quasar/lang/uk'
import { useI18n } from 'vue-i18n'
import { SUPPORTED_LOCALES, resolveLocale } from '../i18n/index.js'

/** Ключ `localStorage`, під яким лежить обрана користувачем мова. */
export const LOCALE_STORAGE_KEY = 'mytest.locale'

/** Мовні пакети Quasar за кодом нашої локалі. */
export const QUASAR_LANGS = { uk: langUk, en: langEnUs, tr: langTr }

/**
 * Читає збережену мову; недоступний `localStorage` (приватний режим, тест) — не помилка.
 * @param {Storage} [storage] - сховище; за замовчуванням `localStorage` вікна
 * @returns {string|null|undefined} збережений код локалі або порожнє значення
 */
export function readStoredLocale(storage = localStorage) {
  try {
    return storage?.getItem(LOCALE_STORAGE_KEY)
  } catch {
    return null
  }
}

/**
 * Запам'ятовує обрану мову до наступного запуску; помилка запису лише скорочує пам'ять вибору.
 * @param {string} locale - код локалі
 * @param {Storage} [storage] - сховище; за замовчуванням `localStorage` вікна
 * @returns {void}
 */
export function storeLocale(locale, storage = localStorage) {
  try {
    storage?.setItem(LOCALE_STORAGE_KEY, locale)
  } catch {
    // Сховище недоступне — вибір діє до закриття вікна, це не привід ламати запуск.
  }
}

/**
 * Стартова мова: збережений вибір користувача важливіший за системні мови ОС.
 * @param {object} [sources] - джерела для підстановки в тестах
 * @param {Storage} [sources.storage] - сховище збереженого вибору
 * @param {string[]} [sources.languages] - системні мови за спаданням пріоритету
 * @returns {string} код підтримуваної локалі
 */
export function detectLocale({ storage = localStorage, languages } = {}) {
  const preferred = languages ?? navigator?.languages
  const system = preferred?.length ? preferred : [navigator?.language]
  return resolveLocale([readStoredLocale(storage), ...system])
}

/**
 * Перемикає мовний пакет Quasar (він же виставляє `lang`/`dir` на `<html>`).
 * @param {string} locale - код локалі
 * @returns {void}
 */
export function applyQuasarLang(locale) {
  const pack = QUASAR_LANGS[locale]
  if (pack) Lang.set(pack)
}

/**
 * Стан перемикача мови інтерфейсу для компонентів.
 * @param {object} [options] - точки підстановки для тестів
 * @param {Storage} [options.storage] - сховище обраної мови
 * @returns {object} поточна локаль, перелік доступних мов і дія перемикання
 */
export function useLocale({ storage } = {}) {
  const { locale, t } = useI18n({ useScope: 'global' })

  const localeOptions = computed(() => SUPPORTED_LOCALES.map(value => ({ value, label: t(`lang.${value}`) })))

  /**
   * Перемикає мову інтерфейсу разом з усіма її побічними ефектами.
   * @param {string} next - бажаний код локалі; нерозпізнаний зводиться до дефолтного
   * @returns {void}
   */
  function setLocale(next) {
    const resolved = resolveLocale([next])
    locale.value = resolved
    storeLocale(resolved, storage)
    applyQuasarLang(resolved)
  }

  return { locale, localeOptions, setLocale }
}
