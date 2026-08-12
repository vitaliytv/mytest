import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

const invoke = vi.fn()
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...args) => invoke(...args) }))

const { E2E_LANGS, renderFeatureMarkdown, useE2eScenarios } = await import('./use-e2e-scenarios.js')

const SCENARIOS = [
  { slug: 'notify-plan', langs: ['uk', 'en', 'tr'] },
  { slug: 'survey', langs: ['en'] }
]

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
 * Маршрутизує `invoke` за іменем команди.
 * @param {Record<string, (args?: object) => unknown>} handlers - обробники на команду
 * @returns {void}
 */
function stubInvoke(handlers) {
  invoke.mockImplementation((command, args) => {
    const handler = handlers[command]
    if (!handler) throw new Error(`unexpected command ${command}`)
    return handler(args)
  })
}

/**
 * Дефолтний happy-path набір обробників.
 * @returns {Record<string, (args?: object) => unknown>} обробники
 */
function defaultHandlers() {
  return {
    e2e_repo_root: () => '/srv/manager',
    e2e_list_scenarios: () => SCENARIOS,
    e2e_read_feature: ({ slug, lang }) => `# ${slug} ${lang}`
  }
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

describe('useE2eScenarios', () => {
  beforeEach(() => {
    invoke.mockReset()
  })

  it('loads repo root and scenarios', async () => {
    stubInvoke(defaultHandlers())
    const state = useE2eScenarios()

    await state.loadScenarios()

    expect(state.repoRoot.value).toBe('/srv/manager')
    expect(state.scenarios.value).toEqual(SCENARIOS)
    expect(state.listError.value).toBe('')
    expect(state.loadingList.value).toBe(false)
  })

  it('surfaces list errors and clears the list', async () => {
    stubInvoke({
      e2e_repo_root: () => rejectAsTauri('MYTEST_MANAGER_REPO не задано')
    })
    const state = useE2eScenarios()

    await state.loadScenarios()

    expect(state.listError.value).toBe('MYTEST_MANAGER_REPO не задано')
    expect(state.scenarios.value).toEqual([])
  })

  it('reads the feature file for the selected scenario and renders it', async () => {
    stubInvoke(defaultHandlers())
    const state = useE2eScenarios()
    await state.loadScenarios()

    await state.selectScenario('notify-plan')
    await nextTick()

    expect(invoke).toHaveBeenCalledWith('e2e_read_feature', { slug: 'notify-plan', lang: 'uk' })
    expect(state.featureHtml.value).toContain('notify-plan uk')
  })

  it('falls back to the first available lang when the current one is missing', async () => {
    stubInvoke(defaultHandlers())
    const state = useE2eScenarios()
    await state.loadScenarios()

    // `survey` має лише `en`, а стартова мова — `uk`.
    await state.selectScenario('survey')

    expect(state.lang.value).toBe('en')
    expect(invoke).toHaveBeenCalledWith('e2e_read_feature', { slug: 'survey', lang: 'en' })
  })

  it('re-reads the feature file when the lang switches', async () => {
    stubInvoke(defaultHandlers())
    const state = useE2eScenarios()
    await state.loadScenarios()
    await state.selectScenario('notify-plan')

    await state.selectLang('tr')

    expect(state.lang.value).toBe('tr')
    expect(invoke).toHaveBeenLastCalledWith('e2e_read_feature', { slug: 'notify-plan', lang: 'tr' })
  })

  it('exposes only the langs a scenario actually has', async () => {
    stubInvoke(defaultHandlers())
    const state = useE2eScenarios()
    await state.loadScenarios()

    expect(state.availableLangs.value).toEqual(E2E_LANGS)

    await state.selectScenario('survey')

    expect(state.availableLangs.value).toEqual(['en'])
  })

  it('surfaces feature read errors', async () => {
    stubInvoke({
      ...defaultHandlers(),
      e2e_read_feature: () => rejectAsTauri('не вдалося прочитати tr.feature.md')
    })
    const state = useE2eScenarios()
    await state.loadScenarios()

    await state.selectScenario('notify-plan')

    expect(state.featureError.value).toBe('не вдалося прочитати tr.feature.md')
    expect(state.featureHtml.value).toBe('')
  })

  it('stores the run outcome and drops the running flag', async () => {
    const outcome = {
      command: 'bunx playwright test e2e/survey/spec.js',
      success: false,
      exitCode: 1,
      screenshots: ['/a.png']
    }
    stubInvoke({ ...defaultHandlers(), e2e_run_spec: () => outcome })
    const state = useE2eScenarios()
    await state.loadScenarios()
    await state.selectScenario('survey')

    await state.runSpec()

    expect(invoke).toHaveBeenLastCalledWith('e2e_run_spec', { slug: 'survey' })
    expect(state.lastRun.value).toEqual(outcome)
    expect(state.running.value).toBe(false)
  })

  it('does not run without a selected scenario', async () => {
    stubInvoke(defaultHandlers())
    const state = useE2eScenarios()

    await state.runSpec()

    expect(invoke).not.toHaveBeenCalledWith('e2e_run_spec', expect.anything())
  })

  it('surfaces run errors from the backend', async () => {
    stubInvoke({
      ...defaultHandlers(),
      e2e_run_spec: () => rejectAsTauri('`bunx` не знайдено у PATH')
    })
    const state = useE2eScenarios()
    await state.loadScenarios()
    await state.selectScenario('survey')

    await state.runSpec()

    expect(state.runError.value).toBe('`bunx` не знайдено у PATH')
    expect(state.lastRun.value).toBeNull()
  })

  it('clears the previous run result when another scenario is selected', async () => {
    stubInvoke({ ...defaultHandlers(), e2e_run_spec: () => ({ success: true, screenshots: [] }) })
    const state = useE2eScenarios()
    await state.loadScenarios()
    await state.selectScenario('survey')
    await state.runSpec()

    await state.selectScenario('notify-plan')

    expect(state.lastRun.value).toBeNull()
  })
})
