/**
 * Стан екрана перегляду e2e-сценаріїв Playwright із зовнішнього репозиторію manager.
 * Тримає список сценаріїв, обраний сценарій із його markdown-описом (uk/en/tr) і
 * результат останнього прогону `spec.js`; уся робота з ФС і процесами — на боці
 * Rust-команд `e2e_*`, тут лише їх виклик, рендер markdown і обробка помилок.
 */
import MarkdownIt from 'markdown-it'
import { invoke } from '@tauri-apps/api/core'

/** Мови описів сценаріїв — дзеркалить `LANGS` у `src-tauri/src/e2e/repo.rs`. */
export const E2E_LANGS = ['uk', 'en', 'tr']

// html: false — сирий HTML з `.feature.md` екранується, а не вставляється в DOM.
// Це і є очищення вводу для `v-html` нижче за течією: у розмітку потрапляють лише
// теги, які згенерував сам markdown-it, ніколи — з тексту файлу.
const md = new MarkdownIt({ html: false, linkify: false, typographer: false })

/**
 * Рендерить markdown-опис сценарію у безпечний HTML.
 * @param {string} source - вміст `<lang>.feature.md`
 * @returns {string} HTML для `v-html`
 */
export function renderFeatureMarkdown(source) {
  return source ? md.render(source) : ''
}

/**
 * Нормалізує помилку з `invoke` у рядок для показу користувачу.
 * @param {unknown} error - будь-що, кинуте Tauri-командою
 * @returns {string} текст помилки
 */
function toMessage(error) {
  return typeof error === 'string' ? error : (error?.message ?? String(error))
}

/**
 * Стан екрана перегляду e2e-сценаріїв: список, опис обраною мовою і прогін Playwright.
 * @returns {object} реактивний стан і дії
 */
export function useE2eScenarios() {
  const repoRoot = ref('')
  const scenarios = ref([])
  const selectedSlug = ref('')
  const lang = ref(E2E_LANGS[0])
  const featureSource = ref('')

  const listError = ref('')
  const featureError = ref('')
  const runError = ref('')

  const loadingList = ref(false)
  const loadingFeature = ref(false)
  const running = ref(false)
  const lastRun = ref(null)

  const featureHtml = computed(() => renderFeatureMarkdown(featureSource.value))
  const selected = computed(() => scenarios.value.find(item => item.slug === selectedSlug.value) ?? null)
  // Мови, для яких у сценарії реально є `.feature.md`; без вибраного — повний набір,
  // щоб перемикач не «стрибав» між порожнім і повним станом.
  const availableLangs = computed(() => (selected.value ? selected.value.langs : E2E_LANGS))

  /**
   * Перечитує `<lang>.feature.md` для поточної пари slug+lang.
   * @returns {Promise<void>}
   */
  async function loadFeature() {
    featureError.value = ''
    featureSource.value = ''
    if (!selectedSlug.value) return

    loadingFeature.value = true
    try {
      featureSource.value = await invoke('e2e_read_feature', { slug: selectedSlug.value, lang: lang.value })
    } catch (error) {
      featureError.value = toMessage(error)
    } finally {
      loadingFeature.value = false
    }
  }

  /**
   * Завантажує список сценаріїв і шлях до репозиторію manager.
   * @returns {Promise<void>}
   */
  async function loadScenarios() {
    listError.value = ''
    loadingList.value = true
    try {
      repoRoot.value = await invoke('e2e_repo_root')
      scenarios.value = await invoke('e2e_list_scenarios')
    } catch (error) {
      listError.value = toMessage(error)
      scenarios.value = []
    } finally {
      loadingList.value = false
    }
  }

  /**
   * Обирає сценарій і читає його опис; мова падає на першу доступну, якщо поточної немає.
   * @param {string} slug - ім'я каталогу сценарію
   * @returns {Promise<void>}
   */
  async function selectScenario(slug) {
    selectedSlug.value = slug
    lastRun.value = null
    runError.value = ''

    const langs = selected.value?.langs ?? []
    if (langs.length > 0 && !langs.includes(lang.value)) {
      lang.value = langs[0]
    }
    await loadFeature()
  }

  /**
   * Перемикає мову опису без втрати обраного сценарію.
   * @param {string} next - код мови з {@link E2E_LANGS}
   * @returns {Promise<void>}
   */
  async function selectLang(next) {
    lang.value = next
    await loadFeature()
  }

  /**
   * Запускає `spec.js` обраного сценарію через Playwright і зберігає результат прогону.
   * @returns {Promise<void>}
   */
  async function runSpec() {
    if (!selectedSlug.value || running.value) return

    runError.value = ''
    lastRun.value = null
    running.value = true
    try {
      lastRun.value = await invoke('e2e_run_spec', { slug: selectedSlug.value })
    } catch (error) {
      runError.value = toMessage(error)
    } finally {
      running.value = false
    }
  }

  return {
    repoRoot,
    scenarios,
    selectedSlug,
    lang,
    featureSource,
    featureHtml,
    availableLangs,
    listError,
    featureError,
    runError,
    loadingList,
    loadingFeature,
    running,
    lastRun,
    loadScenarios,
    selectScenario,
    selectLang,
    runSpec
  }
}
