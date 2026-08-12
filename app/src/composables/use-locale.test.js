import { describe, expect, it, vi } from 'vitest'
import { Lang } from 'quasar'
import { mountI18n } from '../test-utils/i18n.js'
import {
  LOCALE_STORAGE_KEY,
  QUASAR_LANGS,
  applyQuasarLang,
  detectLocale,
  readStoredLocale,
  storeLocale,
  useLocale
} from './use-locale.js'

/**
 * Мінімальне сховище в пам'яті — тести не мають залежати від реального `localStorage`.
 * @param {object} [initial] - початкові пари ключ-значення
 * @returns {Storage} сумісна із `Storage` заглушка
 */
function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value)
  }
}

/**
 * Сховище, яке падає на кожній операції — приватний режим браузера.
 * @returns {Storage} заглушка, що кидає помилку
 */
function brokenStorage() {
  return {
    getItem: () => {
      throw new Error('denied')
    },
    setItem: () => {
      throw new Error('denied')
    }
  }
}

/**
 * Монтує заглушку, щоб дістати стан композабла.
 * @param {string} [locale] - стартова мова
 * @param {Storage} [storage] - сховище обраної мови
 * @returns {object} значення, які повертає `useLocale`
 */
function mountLocale(locale = 'uk', storage = memoryStorage()) {
  const probe = { setup: () => useLocale({ storage }), template: '<div />' }
  return mountI18n(probe, { locale }).wrapper.vm
}

describe('readStoredLocale / storeLocale', () => {
  it('reads back what was stored', () => {
    const storage = memoryStorage()

    storeLocale('tr', storage)

    expect(readStoredLocale(storage)).toBe('tr')
    expect(storage.getItem(LOCALE_STORAGE_KEY)).toBe('tr')
  })

  it('reports nothing stored', () => {
    expect(readStoredLocale(memoryStorage())).toBeNull()
  })

  it('survives a storage that throws', () => {
    expect(readStoredLocale(brokenStorage())).toBeNull()
    expect(() => storeLocale('uk', brokenStorage())).not.toThrow()
  })
})

describe('detectLocale', () => {
  it('prefers the stored choice over the system languages', () => {
    const storage = memoryStorage({ [LOCALE_STORAGE_KEY]: 'tr' })

    expect(detectLocale({ storage, languages: ['en-US'] })).toBe('tr')
  })

  it('takes the first supported system language when nothing is stored', () => {
    expect(detectLocale({ storage: memoryStorage(), languages: ['de-DE', 'en-GB'] })).toBe('en')
  })

  it('falls back when neither the store nor the system offers a supported language', () => {
    expect(detectLocale({ storage: memoryStorage(), languages: ['de'] })).toBe('uk')
  })
})

describe('applyQuasarLang', () => {
  it('switches the Quasar language pack', () => {
    const set = vi.spyOn(Lang, 'set')

    applyQuasarLang('tr')

    expect(set).toHaveBeenCalledWith(QUASAR_LANGS.tr)
    set.mockRestore()
  })

  it('ignores an unsupported locale instead of clearing the pack', () => {
    const set = vi.spyOn(Lang, 'set')

    applyQuasarLang('de')

    expect(set).not.toHaveBeenCalled()
    set.mockRestore()
  })
})

describe('useLocale', () => {
  it('lists every supported language by its native name', () => {
    const { localeOptions } = mountLocale()

    expect(localeOptions).toEqual([
      { value: 'uk', label: 'Українська' },
      { value: 'en', label: 'English' },
      { value: 'tr', label: 'Türkçe' }
    ])
  })

  it('switches the interface language and remembers the choice', () => {
    const set = vi.spyOn(Lang, 'set')
    const storage = memoryStorage()
    const state = mountLocale('uk', storage)

    state.setLocale('tr')

    expect(state.locale).toBe('tr')
    expect(readStoredLocale(storage)).toBe('tr')
    expect(set).toHaveBeenCalledWith(QUASAR_LANGS.tr)
    set.mockRestore()
  })

  it('ignores an unsupported language instead of blanking the interface', () => {
    const state = mountLocale('en')

    state.setLocale('de')

    expect(state.locale).toBe('uk')
  })
})
