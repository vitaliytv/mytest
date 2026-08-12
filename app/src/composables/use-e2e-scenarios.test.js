import { beforeEach, describe, expect, it, vi } from 'vitest'

const invoke = vi.fn()
const openDialog = vi.fn()
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...args) => invoke(...args) }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: (...args) => openDialog(...args) }))

const composable = await import('./use-e2e-scenarios.js')
const { ADD_PROJECT_VALUE, E2E_LANGS, renderFeatureMarkdown, useE2eScenarios } = composable

const MANAGER = '/w/manager/site'
const SHOP = '/w/shop-front'

const PROJECTS = [
  { path: MANAGER, label: 'manager (site)' },
  { path: SHOP, label: 'shop-front' }
]

const SCENARIOS = {
  [MANAGER]: [
    { slug: 'notify-plan', spec: 'e2e/notify-plan/spec.js', langs: ['uk', 'en', 'tr'] },
    { slug: 'smoke', spec: 'e2e/smoke.spec.js', langs: [] },
    { slug: 'survey', spec: 'tests/e2e/survey.spec.js', langs: ['en'] }
  ],
  [SHOP]: [{ slug: 'checkout', spec: 'e2e/checkout/spec.js', langs: ['uk'] }]
}

/**
 * Tauri відхиляє команду рядком, а не `Error` — тести відтворюють саме таку форму.
 * @param {string} message - текст помилки з Rust-команди
 * @returns {Promise<never>} відхилений проміс
 */
function rejectAsTauri(message) {
  // oxlint-disable-next-line prefer-promise-reject-errors -- Tauri віддає рядок, не Error
  return Promise.reject(message)
}

/**
 * Ставить фейковий бекенд: список проєктів у памʼяті + сценарії на проєкт.
 * @param {object} [options] - налаштування фейкового бекенду
 * @param {string} [options.selected] - стартовий вибраний проєкт
 * @param {Record<string, (args?: object) => unknown>} [options.overrides] - перекриття окремих команд
 * @returns {void}
 */
function stubBackend({ selected = MANAGER, overrides = {} } = {}) {
  const settings = { projects: [...PROJECTS], selected }
  const handlers = {
    e2e_list_projects: () => ({ ...settings }),
    e2e_add_project: ({ path }) => {
      if (settings.projects.every(p => p.path !== path)) settings.projects.push({ path, label: path })
      settings.selected = path
      return { ...settings }
    },
    e2e_remove_project: ({ path }) => {
      settings.projects = settings.projects.filter(p => p.path !== path)
      if (settings.selected === path) settings.selected = settings.projects[0]?.path ?? null
      return { ...settings }
    },
    e2e_select_project: ({ path }) => {
      settings.selected = path
      return { ...settings }
    },
    e2e_list_scenarios: ({ project }) => SCENARIOS[project] ?? [],
    e2e_read_feature: ({ slug, lang }) => `# ${slug} ${lang}`,
    ...overrides
  }
  invoke.mockImplementation((command, args) => {
    const handler = handlers[command]
    if (!handler) throw new Error(`unexpected command ${command}`)
    return handler(args)
  })
}

describe('renderFeatureMarkdown', () => {
  it('renders markdown to html', () => {
    expect(renderFeatureMarkdown('# Заголовок')).toContain('<h1>Заголовок</h1>')
  })

  it('returns empty string for empty source', () => {
    expect(renderFeatureMarkdown('')).toBe('')
    expect(renderFeatureMarkdown()).toBe('')
  })

  it('escapes raw html instead of injecting it', () => {
    const html = renderFeatureMarkdown('<img src=x onerror="alert(1)">')

    expect(html).not.toContain('<img')
    expect(html).toContain('&lt;img')
  })
})

describe('useE2eScenarios — проєкти', () => {
  beforeEach(() => {
    invoke.mockReset()
    openDialog.mockReset()
  })

  it('loads the saved project list and the scenarios of the selected one', async () => {
    stubBackend()
    const state = useE2eScenarios()

    await state.loadProjects()

    expect(state.projects.value).toEqual(PROJECTS)
    expect(state.selectedProject.value).toBe(MANAGER)
    expect(state.scenarios.value).toEqual(SCENARIOS[MANAGER])
  })

  it('appends the add-project entry to the dropdown options', async () => {
    stubBackend()
    const state = useE2eScenarios()

    await state.loadProjects()

    expect(state.projectOptions.value).toEqual([
      { label: 'manager (site)', value: MANAGER },
      { label: 'shop-front', value: SHOP },
      { label: '+ Додати проєкт…', value: ADD_PROJECT_VALUE }
    ])
  })

  it('starts empty when nothing is registered yet', async () => {
    invoke.mockImplementation(() => ({ projects: [], selected: null }))
    const state = useE2eScenarios()

    await state.loadProjects()

    expect(state.projects.value).toEqual([])
    expect(state.selectedProject.value).toBe('')
    expect(state.scenarios.value).toEqual([])
    expect(invoke).not.toHaveBeenCalledWith('e2e_list_scenarios', expect.anything())
  })

  it('switches project and reloads its scenarios', async () => {
    stubBackend()
    const state = useE2eScenarios()
    await state.loadProjects()

    await state.selectProject(SHOP)

    expect(invoke).toHaveBeenCalledWith('e2e_select_project', { path: SHOP })
    expect(state.selectedProject.value).toBe(SHOP)
    expect(state.scenarios.value).toEqual(SCENARIOS[SHOP])
  })

  it('clears the open scenario when the project changes', async () => {
    stubBackend()
    const state = useE2eScenarios()
    await state.loadProjects()
    await state.selectScenario('notify-plan')

    await state.selectProject(SHOP)

    expect(state.selectedSlug.value).toBe('')
    expect(state.featureHtml.value).toBe('')
  })

  it('opens the native picker and registers the chosen directory', async () => {
    stubBackend()
    openDialog.mockResolvedValue('/w/new-project')
    const state = useE2eScenarios()
    await state.loadProjects()

    await state.addProject()

    expect(openDialog).toHaveBeenCalledWith(expect.objectContaining({ directory: true, multiple: false }))
    expect(invoke).toHaveBeenCalledWith('e2e_add_project', { path: '/w/new-project' })
    expect(state.selectedProject.value).toBe('/w/new-project')
  })

  it('does nothing when the picker is cancelled', async () => {
    stubBackend()
    openDialog.mockResolvedValue(null)
    const state = useE2eScenarios()
    await state.loadProjects()

    await state.addProject()

    expect(invoke).not.toHaveBeenCalledWith('e2e_add_project', expect.anything())
    expect(state.selectedProject.value).toBe(MANAGER)
  })

  it('routes the add-project dropdown entry to the picker instead of selecting it', async () => {
    stubBackend()
    openDialog.mockResolvedValue(null)
    const state = useE2eScenarios()
    await state.loadProjects()

    await state.selectProject(ADD_PROJECT_VALUE)

    expect(openDialog).toHaveBeenCalled()
    expect(invoke).not.toHaveBeenCalledWith('e2e_select_project', { path: ADD_PROJECT_VALUE })
  })

  it('surfaces the backend error when the directory is not a playwright project', async () => {
    stubBackend({ overrides: { e2e_add_project: () => rejectAsTauri('у /w/x немає playwright.config.*') } })
    openDialog.mockResolvedValue('/w/x')
    const state = useE2eScenarios()
    await state.loadProjects()

    await state.addProject()

    expect(state.projectError.value).toBe('у /w/x немає playwright.config.*')
  })

  it('removes a project and follows the backend selection', async () => {
    stubBackend()
    const state = useE2eScenarios()
    await state.loadProjects()

    await state.removeProject(MANAGER)

    expect(state.projects.value).toEqual([{ path: SHOP, label: 'shop-front' }])
    expect(state.selectedProject.value).toBe(SHOP)
    expect(state.scenarios.value).toEqual(SCENARIOS[SHOP])
  })
})

describe('useE2eScenarios — сценарії', () => {
  beforeEach(() => {
    invoke.mockReset()
    openDialog.mockReset()
  })

  it('surfaces scenario list errors and clears the list', async () => {
    stubBackend({ overrides: { e2e_list_scenarios: () => rejectAsTauri('у проєкті немає каталогу e2e') } })
    const state = useE2eScenarios()

    await state.loadProjects()

    expect(state.listError.value).toBe('у проєкті немає каталогу e2e')
    expect(state.scenarios.value).toEqual([])
  })

  it('reads the feature file of the selected scenario for the selected project', async () => {
    stubBackend()
    const state = useE2eScenarios()
    await state.loadProjects()

    await state.selectScenario('notify-plan')

    expect(invoke).toHaveBeenCalledWith('e2e_read_feature', {
      project: MANAGER,
      slug: 'notify-plan',
      lang: 'uk'
    })
    expect(state.featureHtml.value).toContain('notify-plan uk')
  })

  it('falls back to the first available lang when the current one is missing', async () => {
    stubBackend()
    const state = useE2eScenarios()
    await state.loadProjects()

    // `survey` має лише `en`, а стартова мова — `uk`.
    await state.selectScenario('survey')

    expect(state.lang.value).toBe('en')
  })

  it('re-reads the feature file when the lang switches', async () => {
    stubBackend()
    const state = useE2eScenarios()
    await state.loadProjects()
    await state.selectScenario('notify-plan')

    await state.selectLang('tr')

    expect(state.lang.value).toBe('tr')
    expect(invoke).toHaveBeenLastCalledWith('e2e_read_feature', {
      project: MANAGER,
      slug: 'notify-plan',
      lang: 'tr'
    })
  })

  it('exposes only the langs a scenario actually has', async () => {
    stubBackend()
    const state = useE2eScenarios()
    await state.loadProjects()

    expect(state.availableLangs.value).toEqual(E2E_LANGS)

    await state.selectScenario('survey')

    expect(state.availableLangs.value).toEqual(['en'])
  })

  it('does not read a description for a scenario that has none', async () => {
    stubBackend()
    const state = useE2eScenarios()
    await state.loadProjects()

    await state.selectScenario('smoke')

    expect(invoke).not.toHaveBeenCalledWith('e2e_read_feature', expect.anything())
    expect(state.availableLangs.value).toEqual([])
    expect(state.featureHtml.value).toBe('')
    expect(state.featureError.value).toBe('')
  })

  it('surfaces feature read errors', async () => {
    stubBackend({ overrides: { e2e_read_feature: () => rejectAsTauri('не вдалося прочитати tr.feature.md') } })
    const state = useE2eScenarios()
    await state.loadProjects()

    await state.selectScenario('notify-plan')

    expect(state.featureError.value).toBe('не вдалося прочитати tr.feature.md')
    expect(state.featureHtml.value).toBe('')
  })

  it('runs the spec of the selected project and stores the outcome', async () => {
    const outcome = {
      command: 'bunx playwright test e2e/survey/spec.js',
      success: false,
      exitCode: 1,
      screenshots: ['/a.png']
    }
    stubBackend({ overrides: { e2e_run_spec: () => outcome } })
    const state = useE2eScenarios()
    await state.loadProjects()
    await state.selectScenario('survey')

    await state.runSpec()

    expect(invoke).toHaveBeenLastCalledWith('e2e_run_spec', { project: MANAGER, slug: 'survey' })
    expect(state.lastRun.value).toEqual(outcome)
    expect(state.running.value).toBe(false)
  })

  it('does not run without a selected scenario', async () => {
    stubBackend()
    const state = useE2eScenarios()
    await state.loadProjects()

    await state.runSpec()

    expect(invoke).not.toHaveBeenCalledWith('e2e_run_spec', expect.anything())
  })

  it('surfaces run errors from the backend', async () => {
    stubBackend({ overrides: { e2e_run_spec: () => rejectAsTauri('`bunx` не знайдено у PATH') } })
    const state = useE2eScenarios()
    await state.loadProjects()
    await state.selectScenario('survey')

    await state.runSpec()

    expect(state.runError.value).toBe('`bunx` не знайдено у PATH')
    expect(state.lastRun.value).toBeNull()
  })

  it('clears the previous run result when another scenario is selected', async () => {
    stubBackend({ overrides: { e2e_run_spec: () => ({ success: true, screenshots: [] }) } })
    const state = useE2eScenarios()
    await state.loadProjects()
    await state.selectScenario('survey')
    await state.runSpec()

    await state.selectScenario('notify-plan')

    expect(state.lastRun.value).toBeNull()
  })
})
