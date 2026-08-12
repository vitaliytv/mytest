import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountI18n } from '../test-utils/i18n.js'

const langModule = await import('./NLang.vue')
const NLang = langModule.default

/**
 * Монтує перемикач у `document.body`: меню QBtnDropdown рендериться порталом,
 * тож поза DOM документа його пункти недосяжні.
 * @param {string} [locale] - стартова мова
 * @returns {{wrapper: object, i18n: object}} wrapper і інстанс i18n
 */
function mountLang(locale = 'uk') {
  return mountI18n(NLang, { locale, attachTo: document.body })
}

/**
 * Відкриває випадний список і повертає його пункти з DOM документа.
 * @param {object} wrapper - wrapper перемикача
 * @returns {Promise<HTMLElement[]>} пункти меню
 */
async function openMenu(wrapper) {
  await wrapper.find('button').trigger('click')
  await flushPromises()
  return [...document.querySelectorAll('.q-menu .q-item')]
}

describe('NLang', () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  it('shows the current language by its native name', () => {
    const { wrapper } = mountLang('tr')

    expect(wrapper.text()).toContain('Türkçe')
  })

  it('offers every supported language', async () => {
    const { wrapper } = mountLang()

    const items = await openMenu(wrapper)

    expect(items.map(item => item.textContent.trim())).toEqual(['Українська', 'English', 'Türkçe'])
  })

  it('switches the interface language when an item is picked', async () => {
    const { wrapper, i18n } = mountLang()

    const items = await openMenu(wrapper)
    items[1].click()
    await flushPromises()

    expect(i18n.global.locale.value).toBe('en')
    expect(wrapper.text()).toContain('English')
  })
})
