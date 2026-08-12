/**
 * Монтування компонентів і композаблів, що читають переклади: той самий mountQuasar,
 * але з власним інстансом vue-i18n на кожен тест — спільний інстанс протікав би
 * обраною локаллю між тестами.
 */
import { mountQuasar } from './quasar.js'
import { createAppI18n } from '../i18n/index.js'

/**
 * Монтує компонент із зареєстрованими Quasar і vue-i18n.
 * @param {object} component - компонент або inline-заглушка з `setup()`
 * @param {object} [options] - опції монтування, що передаються далі
 * @param {string} [options.locale] - стартова мова інтерфейсу
 * @returns {{wrapper: object, i18n: object}} wrapper і створений інстанс i18n
 */
export function mountI18n(component, { locale = 'uk', ...options } = {}) {
  const i18n = createAppI18n(locale)
  const wrapper = mountQuasar(component, {
    ...options,
    global: {
      ...options.global,
      plugins: [...(options.global?.plugins ?? []), i18n]
    }
  })
  return { wrapper, i18n }
}
