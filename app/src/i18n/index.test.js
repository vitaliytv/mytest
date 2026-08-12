import { describe, expect, it } from 'vitest'
import { FALLBACK_LOCALE, MESSAGES, SUPPORTED_LOCALES, createAppI18n, resolveLocale } from './index.js'

/**
 * Розгортає вкладений каталог у плаский набір ключів (`app.tabs.home`).
 * @param {object} node - вузол каталогу
 * @param {string} [prefix] - шлях до вузла
 * @returns {string[]} усі листові ключі
 */
function flatKeys(node, prefix = '') {
  return Object.entries(node).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof value === 'object' ? flatKeys(value, path) : [path]
  })
}

describe('resolveLocale', () => {
  it('accepts a supported locale as is', () => {
    expect(resolveLocale(['en'])).toBe('en')
  })

  it('drops the region of a BCP 47 tag', () => {
    expect(resolveLocale(['tr-TR'])).toBe('tr')
    expect(resolveLocale(['uk_UA'])).toBe('uk')
    expect(resolveLocale(['EN-GB'])).toBe('en')
  })

  it('takes the first supported candidate and ignores unsupported ones', () => {
    expect(resolveLocale(['de', 'fr', 'tr', 'en'])).toBe('tr')
  })

  it('falls back when nothing matches', () => {
    expect(resolveLocale(['de'])).toBe(FALLBACK_LOCALE)
    expect(resolveLocale([])).toBe(FALLBACK_LOCALE)
    expect(resolveLocale()).toBe(FALLBACK_LOCALE)
  })

  it('skips non-string candidates instead of throwing', () => {
    expect(resolveLocale([null, undefined, 42, 'tr'])).toBe('tr')
  })
})

describe('translation catalogues', () => {
  it('covers every supported locale', () => {
    expect(Object.keys(MESSAGES).toSorted()).toEqual(SUPPORTED_LOCALES.toSorted())
  })

  // Розбіжність ключів означає, що якась мова мовчки показує текст fallback-локалі.
  it('declares exactly the same keys in every locale', () => {
    const base = flatKeys(MESSAGES[FALLBACK_LOCALE]).toSorted()

    for (const locale of SUPPORTED_LOCALES) {
      expect(flatKeys(MESSAGES[locale]).toSorted(), locale).toEqual(base)
    }
  })
})

describe('createAppI18n', () => {
  it('starts in the requested locale with the fallback configured', () => {
    const i18n = createAppI18n('tr')

    expect(i18n.global.locale.value).toBe('tr')
    expect(i18n.global.fallbackLocale.value).toBe(FALLBACK_LOCALE)
    expect(i18n.global.t('app.tabs.home')).toBe('Ana sayfa')
  })

  it('falls back for an unknown locale', () => {
    expect(createAppI18n('de').global.locale.value).toBe(FALLBACK_LOCALE)
    expect(createAppI18n().global.locale.value).toBe(FALLBACK_LOCALE)
  })
})
