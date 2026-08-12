import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountQuasar } from '../test-utils/quasar.js'

const invoke = vi.fn()
const openDialog = vi.fn()
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...args) => invoke(...args) }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: (...args) => openDialog(...args) }))

const { ADD_PROJECT_VALUE } = await import('../composables/use-e2e-scenarios.js')
const viewerModule = await import('./NE2eViewer.vue')
const NE2eViewer = viewerModule.default

const MANAGER = '/w/manager/site'
const SHOP = '/w/shop-front'

const PROJECTS = [
  { path: MANAGER, label: 'manager (site)' },
  { path: SHOP, label: 'shop-front' }
]

const SCENARIOS = {
  [MANAGER]: [
    { slug: 'notify-plan', spec: 'e2e/notify-plan/spec.js', langs: ['uk', 'en', 'tr'] },
    { slug: 'survey', spec: 'e2e/survey/spec.js', langs: ['en'] },
    { slug: 'smoke', spec: 'tests/e2e/smoke.spec.js', langs: [] }
  ],
  [SHOP]: [{ slug: 'checkout', spec: 'e2e/checkout/spec.js', langs: ['uk'] }]
}

const PASSED_RUN = {
  command: 'bunx playwright test e2e/notify-plan/spec.js',
  cwd: MANAGER,
  exitCode: 0,
  success: true,
  stdout: '2 passed',
  stderr: '',
  screenshots: []
}

const FAILED_RUN = {
  ...PASSED_RUN,
  exitCode: 1,
  success: false,
  stdout: '1 failed',
  screenshots: [`${MANAGER}/test-results/e2e-notify-plan-spec-chromium/test-failed-1.png`]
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
 * Маршрутизує `invoke` за іменем команди, доповнюючи happy-path дефолти.
 * @param {Record<string, (args?: object) => unknown>} [overrides] - обробники, що перекривають дефолтні
 * @param {object} [settings] - стартовий список проєктів
 * @returns {void}
 */
function stubInvoke(overrides = {}, settings) {
  settings ??= { projects: PROJECTS, selected: MANAGER }
  const handlers = {
    e2e_list_projects: () => settings,
    e2e_select_project: ({ path }) => ({ ...settings, selected: path }),
    e2e_add_project: ({ path }) => ({ projects: [...PROJECTS, { path, label: path }], selected: path }),
    e2e_remove_project: () => ({ projects: [PROJECTS[1]], selected: SHOP }),
    e2e_list_scenarios: ({ project }) => SCENARIOS[project] ?? [],
    e2e_read_feature: ({ slug, lang }) => `# ${slug}\n\nОпис мовою ${lang}.`,
    ...overrides
  }
  invoke.mockImplementation((command, args) => handlers[command](args))
}

/**
 * Монтує екран і дочікується початкового завантаження проєктів і сценаріїв.
 * @returns {Promise<object>} wrapper компонента
 */
async function mountViewer() {
  const wrapper = mountQuasar(NE2eViewer)
  await flushPromises()
  return wrapper
}

/**
 * Знаходить кнопку Run і клікає її.
 * @param {object} wrapper - wrapper компонента
 * @returns {Promise<void>}
 */
async function clickRun(wrapper) {
  const runBtn = wrapper.findAll('button').find(btn => btn.text().includes('Run'))
  await runBtn.trigger('click')
  await flushPromises()
}

describe('NE2eViewer', () => {
  beforeEach(() => {
    invoke.mockReset()
    openDialog.mockReset()
  })

  it('shows the scenarios of the saved selected project', async () => {
    stubInvoke()

    const wrapper = await mountViewer()

    expect(invoke).toHaveBeenCalledWith('e2e_list_scenarios', { project: MANAGER })
    expect(wrapper.text()).toContain('notify-plan')
    expect(wrapper.text()).toContain('survey')
  })

  it('prompts to add a project when none is registered', async () => {
    stubInvoke({}, { projects: [], selected: null })

    const wrapper = await mountViewer()

    expect(wrapper.text()).toContain('Додай Playwright-проєкт')
  })

  it('opens the native picker from the add-project dropdown entry', async () => {
    stubInvoke()
    openDialog.mockResolvedValue('/w/new-project')
    const wrapper = await mountViewer()

    await wrapper.findComponent({ name: 'QSelect' }).vm.$emit('update:model-value', ADD_PROJECT_VALUE)
    await flushPromises()

    expect(openDialog).toHaveBeenCalledWith(expect.objectContaining({ directory: true }))
    expect(invoke).toHaveBeenCalledWith('e2e_add_project', { path: '/w/new-project' })
  })

  it('switches to another project and lists its scenarios', async () => {
    stubInvoke()
    const wrapper = await mountViewer()

    await wrapper.findComponent({ name: 'QSelect' }).vm.$emit('update:model-value', SHOP)
    await flushPromises()

    expect(invoke).toHaveBeenCalledWith('e2e_list_scenarios', { project: SHOP })
    expect(wrapper.text()).toContain('checkout')
    expect(wrapper.text()).not.toContain('notify-plan')
  })

  it('shows the backend error when the test dir from the config is missing', async () => {
    stubInvoke({
      e2e_list_scenarios: () => rejectAsTauri('каталогу /w/manager/site/e2e не існує — перевір testDir')
    })

    const wrapper = await mountViewer()

    expect(wrapper.text()).toContain('перевір testDir')
  })

  it('shows the spec path of every scenario', async () => {
    stubInvoke()

    const wrapper = await mountViewer()

    expect(wrapper.text()).toContain('e2e/notify-plan/spec.js')
    expect(wrapper.text()).toContain('tests/e2e/smoke.spec.js')
  })

  it('keeps a scenario without descriptions usable instead of erroring', async () => {
    stubInvoke()
    const wrapper = await mountViewer()

    await wrapper.findAll('.q-list .q-item')[2].trigger('click')
    await flushPromises()

    expect(invoke).not.toHaveBeenCalledWith('e2e_read_feature', expect.anything())
    expect(wrapper.findAll('.q-btn-toggle .q-btn')).toEqual([])
    expect(wrapper.text()).toContain('Опису немає')
    expect(wrapper.findAll('button').some(btn => btn.text().includes('Run'))).toBe(true)
  })

  it('renders the feature markdown of the clicked scenario as html', async () => {
    stubInvoke()
    const wrapper = await mountViewer()

    await wrapper.findAll('.q-list .q-item')[0].trigger('click')
    await flushPromises()

    expect(wrapper.find('.feature-md').html()).toContain('<h1>notify-plan</h1>')
    expect(wrapper.text()).toContain('Опис мовою uk')
  })

  it('re-reads the feature file when another lang is picked', async () => {
    stubInvoke()
    const wrapper = await mountViewer()
    await wrapper.findAll('.q-list .q-item')[0].trigger('click')
    await flushPromises()

    const trButton = wrapper.findAll('.q-btn-toggle .q-btn').find(btn => btn.text() === 'tr')
    await trButton.trigger('click')
    await flushPromises()

    expect(invoke).toHaveBeenLastCalledWith('e2e_read_feature', {
      project: MANAGER,
      slug: 'notify-plan',
      lang: 'tr'
    })
    expect(wrapper.text()).toContain('Опис мовою tr')
  })

  it('offers only the langs the scenario actually has', async () => {
    stubInvoke()
    const wrapper = await mountViewer()

    await wrapper.findAll('.q-list .q-item')[1].trigger('click')
    await flushPromises()

    expect(wrapper.findAll('.q-btn-toggle .q-btn').map(btn => btn.text())).toEqual(['en'])
  })

  it('reports a passing run', async () => {
    stubInvoke({ e2e_run_spec: () => PASSED_RUN })
    const wrapper = await mountViewer()
    await wrapper.findAll('.q-list .q-item')[0].trigger('click')
    await flushPromises()

    await clickRun(wrapper)

    expect(invoke).toHaveBeenLastCalledWith('e2e_run_spec', { project: MANAGER, slug: 'notify-plan' })
    expect(wrapper.text()).toContain('Passed')
  })

  it('reports a failing run with the exit code and screenshot path', async () => {
    stubInvoke({ e2e_run_spec: () => FAILED_RUN })
    const wrapper = await mountViewer()
    await wrapper.findAll('.q-list .q-item')[0].trigger('click')
    await flushPromises()

    await clickRun(wrapper)

    expect(wrapper.text()).toContain('Failed (exit 1)')
    expect(wrapper.text()).toContain('test-failed-1.png')
  })

  it('shows the spawn error when playwright cannot be started', async () => {
    stubInvoke({ e2e_run_spec: () => rejectAsTauri('`bunx` не знайдено у PATH') })
    const wrapper = await mountViewer()
    await wrapper.findAll('.q-list .q-item')[0].trigger('click')
    await flushPromises()

    await clickRun(wrapper)

    expect(wrapper.text()).toContain('`bunx` не знайдено у PATH')
  })
})
