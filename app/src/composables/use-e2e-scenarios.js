/**
 * Стан екрана перегляду e2e-сценаріїв Playwright із зовнішнього репозиторію manager.
 * Тримає список сценаріїв, обраний сценарій із його markdown-описом (uk/en/tr) і
 * результат останнього прогону `spec.js`; уся робота з ФС і процесами — на боці
 * Rust-команд `e2e_*`, тут лише їх виклик, рендер markdown і обробка помилок.
 *
 * Помилки зберігаються дескрипторами `{ code, params }`, а не готовим текстом: інакше
 * повідомлення лишалося б мовою, активною на момент збою, після перемикання інтерфейсу.
 */
import MarkdownIt from 'markdown-it'
import { invoke } from '@tauri-apps/api/core'
import { normalizeCommandError } from './use-command-error.js'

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
 * Стартова мова опису: мова інтерфейсу, якщо описи такою мовою взагалі бувають.
 * @param {string|undefined} preferred - код мови інтерфейсу
 * @returns {string} код мови з {@link E2E_LANGS}
 */
function initialLang(preferred) {
  return E2E_LANGS.includes(preferred) ? preferred : E2E_LANGS[0]
}

/**
 * Стан екрана перегляду e2e-сценаріїв: список, опис обраною мовою і прогін Playwright.
 * @param {object} [preferredLang] - ref з мовою інтерфейсу; опис стартує й слідує за нею
 * @returns {object} реактивний стан і дії
 */
export function useE2eScenarios(preferredLang) {
  const repoRoot = ref('')
  const scenarios = ref([])
  const selectedSlug = ref('')
  const lang = ref(initialLang(preferredLang?.value))
  const featureSource = ref('')

  const listError = ref(null)
  const featureError = ref(null)
  const runError = ref(null)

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
    featureError.value = null
    featureSource.value = ''
    if (!selectedSlug.value) return

    loadingFeature.value = true
    try {
      featureSource.value = await invoke('e2e_read_feature', { slug: selectedSlug.value, lang: lang.value })
    } catch (error) {
      featureError.value = normalizeCommandError(error)
    } finally {
      loadingFeature.value = false
    }
  }

  /**
   * Завантажує список сценаріїв і шлях до репозиторію manager.
   * @returns {Promise<void>}
   */
  async function loadScenarios() {
    listError.value = null
    loadingList.value = true
    try {
      repoRoot.value = await invoke('e2e_repo_root')
      scenarios.value = await invoke('e2e_list_scenarios')
    } catch (error) {
      listError.value = normalizeCommandError(error)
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
    runError.value = null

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

    runError.value = null
    lastRun.value = null
    running.value = true
    try {
      lastRun.value = await invoke('e2e_run_spec', { slug: selectedSlug.value })
    } catch (error) {
      runError.value = normalizeCommandError(error)
    } finally {
      running.value = false
    }
  }

  // Опис читаємо мовою інтерфейсу, доки вона є в сценарію: перемикання мови в хедері
  // без цього лишало б опис попередньою мовою.
  if (preferredLang) {
    watch(preferredLang, async next => {
      if (next === lang.value || !E2E_LANGS.includes(next)) return
      if (selectedSlug.value && !availableLangs.value.includes(next)) return
      await selectLang(next)
    })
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
