import { describe, expect, it } from 'vitest'
import { mountI18n } from '../test-utils/i18n.js'
import { normalizeCommandError, useCommandErrorText } from './use-command-error.js'

/**
 * Монтує заглушку, щоб дістати `errorText` з композабла (він потребує активного компонента).
 * @param {string} [locale] - мова інтерфейсу
 * @returns {{errorText: (descriptor: object|null) => string, i18n: object}} функція перекладу та інстанс i18n
 */
function mountErrorText(locale = 'uk') {
  const probe = {
    setup: () => ({ errorText: useCommandErrorText() }),
    template: '<div />'
  }
  const { wrapper, i18n } = mountI18n(probe, { locale })
  return { errorText: wrapper.vm.errorText, i18n }
}

describe('normalizeCommandError', () => {
  it('keeps the code and params of a CommandError', () => {
    expect(normalizeCommandError({ code: 'siteDirMissing', params: { path: '/srv' } })).toEqual({
      code: 'siteDirMissing',
      params: { path: '/srv' }
    })
  })

  it('defaults missing params to an empty object', () => {
    expect(normalizeCommandError({ code: 'bunxNotFound' })).toEqual({ code: 'bunxNotFound', params: {} })
  })

  it('wraps a plain string rejection as an unknown error', () => {
    expect(normalizeCommandError('boom')).toEqual({ code: 'unknown', params: { reason: 'boom' } })
  })

  it('wraps an Error instance by its message', () => {
    expect(normalizeCommandError(new Error('broken'))).toEqual({ code: 'unknown', params: { reason: 'broken' } })
  })

  it('stringifies anything else', () => {
    expect(normalizeCommandError(null)).toEqual({ code: 'unknown', params: { reason: 'null' } })
  })
})

describe('useCommandErrorText', () => {
  it('returns an empty string when there is no error', () => {
    const { errorText } = mountErrorText()

    expect(errorText(null)).toBe('')
  })

  it('translates a known code with its params', () => {
    const { errorText } = mountErrorText()

    expect(errorText({ code: 'testDirMissing', params: { path: '/srv/site/e2e' } })).toContain('/srv/site/e2e')
  })

  it('translates the same descriptor into the current interface language', () => {
    const { errorText, i18n } = mountErrorText()
    const descriptor = { code: 'bunxNotFound', params: {} }

    expect(errorText(descriptor)).toContain('не знайдено у PATH')

    i18n.global.locale.value = 'en'

    expect(errorText(descriptor)).toContain('not found in PATH')
  })

  // Backend новіший за фронтенд не має показувати голий ключ на кшталт `errors.somethingNew`.
  it('falls back to the unknown-error message for an unmapped code', () => {
    const { errorText } = mountErrorText()

    const text = errorText({ code: 'somethingNew', params: {} })

    expect(text).toContain('somethingNew')
    expect(text).not.toContain('errors.')
  })
})
