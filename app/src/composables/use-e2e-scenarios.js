/**
 * Стан екрана перегляду e2e-сценаріїв Playwright із зовнішніх проєктів.
 * Тримає список зареєстрованих проєктів (випадайка) і — для вибраного — список
 * сценаріїв, markdown-опис обраного (uk/en/tr) та результат останнього прогону
 * `spec.js`; уся робота з ФС і процесами — на боці Rust-команд `e2e_*`, тут лише
 * їх виклик, нативний вибір каталогу, рендер markdown і обробка помилок.
 *
 * Помилки зберігаються дескрипторами `{ code, params }`, а не готовим текстом: інакше
 * повідомлення лишалося б мовою, активною на момент збою, після перемикання інтерфейсу.
 */
import MarkdownIt from 'markdown-it'
import { invoke } from '@tauri-apps/api/core'
import { open } from '@tauri-apps/plugin-dialog'
import { normalizeCommandError } from './use-command-error.js'

/** Мови описів сценаріїв — дзеркалить `LANGS` у `src-tauri/src/e2e/project.rs`. */
export const E2E_LANGS = ['uk', 'en', 'tr']

// Службове значення пункту «Додати проєкт…»: реальні проєкти — завжди абсолютні
// шляхи, тож цей токен із ними не сплутається.
/** Значення пункту випадайки, що відкриває нативний вибір каталогу. */
export const ADD_PROJECT_VALUE = '__add_project__'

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
 * Стан екрана: проєкти, сценарії, опис обраною мовою і прогін Playwright.
 * @param {object} [options] - звʼязки з шаром інтерфейсу
 * @param {object} [options.preferredLang] - ref з мовою інтерфейсу; опис стартує й слідує за нею
 * @param {object} [options.pickerTitle] - ref із заголовком нативного вибору каталогу
 * @returns {object} реактивний стан і дії
 */
export function useE2eScenarios({ preferredLang, pickerTitle } = {}) {
  const projects = ref([])
  const selectedProject = ref('')
  const scenarios = ref([])
  const selectedSlug = ref('')
  const lang = ref(initialLang(preferredLang?.value))
  const featureSource = ref('')

  const projectError = ref(null)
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
   * Скидає все, що стосується попередньо обраного сценарію.
   * @returns {void}
   */
  function resetScenario() {
    selectedSlug.value = ''
    featureSource.value = ''
    featureError.value = null
    lastRun.value = null
    runError.value = null
  }

  /**
   * Перечитує `<lang>.feature.md` для поточної пари slug+lang.
   * Опис — річ необовʼязкова: у сценарію без жодного `.feature.md` читати нічого,
   * і це не помилка, тож бекенд навіть не смикаємо.
   * @returns {Promise<void>}
   */
  async function loadFeature() {
    featureError.value = null
    featureSource.value = ''
    if (!selectedSlug.value || !selectedProject.value) return
    if (availableLangs.value.length === 0) return

    loadingFeature.value = true
    try {
      featureSource.value = await invoke('e2e_read_feature', {
        project: selectedProject.value,
        slug: selectedSlug.value,
        lang: lang.value
      })
    } catch (error) {
      featureError.value = normalizeCommandError(error)
    } finally {
      loadingFeature.value = false
    }
  }

  /**
   * Читає сценарії вибраного проєкту; без вибраного проєкту список порожній.
   * @returns {Promise<void>}
   */
  async function loadScenarios() {
    listError.value = null
    scenarios.value = []
    resetScenario()
    if (!selectedProject.value) return

    loadingList.value = true
    try {
      scenarios.value = await invoke('e2e_list_scenarios', { project: selectedProject.value })
    } catch (error) {
      listError.value = normalizeCommandError(error)
    } finally {
      loadingList.value = false
    }
  }

  /**
   * Застосовує список проєктів, що повернув бекенд, і перечитує сценарії вибраного.
   * @param {object} settings - `{ projects, selected }` з Rust-команди
   * @returns {Promise<void>}
   */
  async function applySettings(settings) {
    projects.value = settings.projects ?? []
    const next = settings.selected ?? ''
    const changed = next !== selectedProject.value
    selectedProject.value = next
    if (changed || scenarios.value.length === 0) await loadScenarios()
  }

  /**
   * Завантажує збережений список проєктів і сценарії вибраного.
   * @returns {Promise<void>}
   */
  async function loadProjects() {
    projectError.value = null
    try {
      await applySettings(await invoke('e2e_list_projects'))
    } catch (error) {
      projectError.value = normalizeCommandError(error)
    }
  }

  /**
   * Відкриває нативний вибір каталогу і реєструє обраний Playwright-проєкт.
   * @returns {Promise<void>}
   */
  async function addProject() {
    projectError.value = null
    try {
      const picked = await open({ directory: true, multiple: false, title: pickerTitle?.value })
      if (!picked) return
      await applySettings(await invoke('e2e_add_project', { path: picked }))
    } catch (error) {
      projectError.value = normalizeCommandError(error)
    }
  }

  /**
   * Прибирає проєкт зі збереженого списку.
   * @param {string} path - шлях проєкту
   * @returns {Promise<void>}
   */
  async function removeProject(path) {
    projectError.value = null
    try {
      await applySettings(await invoke('e2e_remove_project', { path }))
    } catch (error) {
      projectError.value = normalizeCommandError(error)
    }
  }

  /**
   * Обробляє вибір у випадайці: службовий пункт відкриває діалог, решта — перемикає проєкт.
   * @param {string} path - шлях проєкту або {@link ADD_PROJECT_VALUE}
   * @returns {Promise<void>}
   */
  async function selectProject(path) {
    if (path === ADD_PROJECT_VALUE) {
      await addProject()
      return
    }
    if (!path || path === selectedProject.value) return

    projectError.value = null
    try {
      await applySettings(await invoke('e2e_select_project', { path }))
    } catch (error) {
      projectError.value = normalizeCommandError(error)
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
    if (!selectedSlug.value || !selectedProject.value || running.value) return

    runError.value = null
    lastRun.value = null
    running.value = true
    try {
      lastRun.value = await invoke('e2e_run_spec', {
        project: selectedProject.value,
        slug: selectedSlug.value
      })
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
    projects,
    selectedProject,
    scenarios,
    selectedSlug,
    lang,
    featureSource,
    featureHtml,
    availableLangs,
    projectError,
    listError,
    featureError,
    runError,
    loadingList,
    loadingFeature,
    running,
    lastRun,
    loadProjects,
    addProject,
    removeProject,
    selectProject,
    selectScenario,
    selectLang,
    runSpec
  }
}
