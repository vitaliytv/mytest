import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'

const invoke = vi.fn()
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...args) => invoke(...args) }))

const { E2E_LANGS, renderFeatureMarkdown, useE2eScenarios } = await import('./use-e2e-scenarios.js')

const SCENARIOS = [
  { slug: 'notify-plan', langs: ['uk', 'en', 'tr'] },
  { slug: 'survey', langs: ['en'] }
]

/**
 * Rust-команда відхиляється дескриптором `CommandError`, а не `Error` — тести відтворюють саме таку форму.
 * @param {string} code - код помилки з `src-tauri/src/error.rs`
 * @param {object} [params] - іменовані підстановки повідомлення
 * @returns {Promise<never>} відхилений проміс
 */
function rejectAsTauri(code, params = {}) {
  // oxlint-disable-next-line prefer-promise-reject-errors -- Tauri віддає простий об'єкт, не Error
  return Promise.reject({ code, params })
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
    expect(state.listError.value).toBeNull()
    expect(state.loadingList.value).toBe(false)
  })

  it('surfaces list errors as translatable descriptors and clears the list', async () => {
    stubInvoke({
      e2e_repo_root: () => rejectAsTauri('repoNotConfigured', { env: 'MYTEST_MANAGER_REPO' })
    })
    const state = useE2eScenarios()

    await state.loadScenarios()

    expect(state.listError.value).toEqual({
      code: 'repoNotConfigured',
      params: { env: 'MYTEST_MANAGER_REPO' }
    })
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
      e2e_read_feature: () => rejectAsTauri('featureUnreadable', { path: '/srv/uk.feature.md', reason: 'ENOENT' })
    })
    const state = useE2eScenarios()
    await state.loadScenarios()

    await state.selectScenario('notify-plan')

    expect(state.featureError.value.code).toBe('featureUnreadable')
    expect(state.featureError.value.params.path).toBe('/srv/uk.feature.md')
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
      e2e_run_spec: () => rejectAsTauri('bunxNotFound')
    })
    const state = useE2eScenarios()
    await state.loadScenarios()
    await state.selectScenario('survey')

    await state.runSpec()

    expect(state.runError.value).toEqual({ code: 'bunxNotFound', params: {} })
    expect(state.lastRun.value).toBeNull()
  })

  it('starts the description in the interface language', async () => {
    stubInvoke(defaultHandlers())
    const state = useE2eScenarios(ref('tr'))
    await state.loadScenarios()

    await state.selectScenario('notify-plan')

    expect(state.lang.value).toBe('tr')
    expect(invoke).toHaveBeenLastCalledWith('e2e_read_feature', { slug: 'notify-plan', lang: 'tr' })
  })

  it('falls back to the default description lang for an interface lang without descriptions', () => {
    const state = useE2eScenarios(ref('de'))

    expect(state.lang.value).toBe(E2E_LANGS[0])
  })

  it('re-reads the description when the interface language switches', async () => {
    stubInvoke(defaultHandlers())
    const uiLocale = ref('uk')
    const state = useE2eScenarios(uiLocale)
    await state.loadScenarios()
    await state.selectScenario('notify-plan')

    uiLocale.value = 'en'
    await flushPromises()

    expect(state.lang.value).toBe('en')
    expect(invoke).toHaveBeenLastCalledWith('e2e_read_feature', { slug: 'notify-plan', lang: 'en' })
  })

  it('keeps the description lang when the scenario has no description in the new interface language', async () => {
    stubInvoke(defaultHandlers())
    const uiLocale = ref('en')
    const state = useE2eScenarios(uiLocale)
    await state.loadScenarios()
    // `survey` існує лише англійською.
    await state.selectScenario('survey')

    uiLocale.value = 'tr'
    await flushPromises()

    expect(state.lang.value).toBe('en')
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
