/**
 * Переклад помилок Tauri-команд. Rust віддає `{ code, params }` замість готового речення
 * (див. `src-tauri/src/error.rs`), тому текст добирається тут — і сам перемальовується,
 * коли користувач змінює мову інтерфейсу вже після появи помилки.
 */
import { useI18n } from 'vue-i18n'

/**
 * Зводить будь-що, чим відхилилась команда, до дескриптора `{ code, params }`.
 * Рядок (помилка не з нашого `CommandError`) лишається текстом у параметрі `reason`.
 * @param {unknown} error - значення, яким відхилився `invoke`
 * @returns {{code: string, params: object}} дескриптор для перекладу
 */
export function normalizeCommandError(error) {
  if (typeof error?.code === 'string') {
    return { code: error.code, params: error.params ?? {} }
  }
  const reason = typeof error === 'string' ? error : (error?.message ?? String(error))
  return { code: 'unknown', params: { reason } }
}

/**
 * Функція перекладу дескриптора помилки поточною мовою інтерфейсу.
 * @returns {(descriptor: object|null) => string} текст помилки; порожній рядок, якщо помилки немає
 */
export function useCommandErrorText() {
  const { t, te } = useI18n({ useScope: 'global' })

  return descriptor => {
    if (!descriptor) return ''
    const key = `errors.${descriptor.code}`
    // Незнайомий код (backend новіший за фронтенд) не має показуватись голим ключем.
    return te(key) ? t(key, descriptor.params) : t('errors.unknown', { reason: descriptor.code })
  }
}
