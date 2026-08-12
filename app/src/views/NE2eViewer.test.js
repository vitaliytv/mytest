import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountQuasar } from '../test-utils/quasar.js'

const invoke = vi.fn()
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...args) => invoke(...args) }))

const viewerModule = await import('./NE2eViewer.vue')
const NE2eViewer = viewerModule.default

const SCENARIOS = [
  { slug: 'notify-plan', langs: ['uk', 'en', 'tr'] },
  { slug: 'survey', langs: ['en'] }
]

const PASSED_RUN = {
  command: 'bunx playwright test e2e/notify-plan/spec.js',
  cwd: '/srv/manager/site',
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
  screenshots: ['/srv/manager/site/test-results/e2e-notify-plan-spec-chromium/test-failed-1.png']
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
 * @returns {void}
 */
function stubInvoke(overrides = {}) {
  const handlers = {
    e2e_repo_root: () => '/srv/manager',
    e2e_list_scenarios: () => SCENARIOS,
    e2e_read_feature: ({ slug, lang }) => `# ${slug}\n\nОпис мовою ${lang}.`,
    ...overrides
  }
  invoke.mockImplementation((command, args) => handlers[command](args))
}

/**
 * Монтує екран і дочікується початкового завантаження списку.
 * @returns {Promise<object>} wrapper компонента
 */
async function mountViewer() {
  const wrapper = mountQuasar(NE2eViewer)
  await flushPromises()
  return wrapper
}

describe('NE2eViewer', () => {
  beforeEach(() => {
    invoke.mockReset()
  })

  it('shows the configured repo root and the scenario list', async () => {
    stubInvoke()

    const wrapper = await mountViewer()

    expect(wrapper.text()).toContain('/srv/manager')
    expect(wrapper.text()).toContain('notify-plan')
    expect(wrapper.text()).toContain('survey')
  })

  it('shows the backend error when the repo is not configured', async () => {
    stubInvoke({ e2e_repo_root: () => rejectAsTauri('MYTEST_MANAGER_REPO не задано') })

    const wrapper = await mountViewer()

    expect(wrapper.text()).toContain('MYTEST_MANAGER_REPO не задано')
  })

  it('renders the feature markdown of the clicked scenario as html', async () => {
    stubInvoke()
    const wrapper = await mountViewer()

    await wrapper.findAll('.q-item')[0].trigger('click')
    await flushPromises()

    expect(wrapper.find('.feature-md').html()).toContain('<h1>notify-plan</h1>')
    expect(wrapper.text()).toContain('Опис мовою uk')
  })

  it('re-reads the feature file when another lang is picked', async () => {
    stubInvoke()
    const wrapper = await mountViewer()
    await wrapper.findAll('.q-item')[0].trigger('click')
    await flushPromises()

    const trButton = wrapper.findAll('.q-btn-toggle .q-btn').find(btn => btn.text() === 'tr')
    await trButton.trigger('click')
    await flushPromises()

    expect(invoke).toHaveBeenLastCalledWith('e2e_read_feature', { slug: 'notify-plan', lang: 'tr' })
    expect(wrapper.text()).toContain('Опис мовою tr')
  })

  it('offers only the langs the scenario actually has', async () => {
    stubInvoke()
    const wrapper = await mountViewer()

    await wrapper.findAll('.q-item')[1].trigger('click')
    await flushPromises()

    const labels = wrapper.findAll('.q-btn-toggle .q-btn').map(btn => btn.text())
    expect(labels).toEqual(['en'])
  })

  it('reports a passing run', async () => {
    stubInvoke({ e2e_run_spec: () => PASSED_RUN })
    const wrapper = await mountViewer()
    await wrapper.findAll('.q-item')[0].trigger('click')
    await flushPromises()

    await wrapper
      .findAll('button')
      .find(btn => btn.text().includes('Run'))
      .trigger('click')
    await flushPromises()

    expect(invoke).toHaveBeenLastCalledWith('e2e_run_spec', { slug: 'notify-plan' })
    expect(wrapper.text()).toContain('Passed')
  })

  it('reports a failing run with the exit code and screenshot path', async () => {
    stubInvoke({ e2e_run_spec: () => FAILED_RUN })
    const wrapper = await mountViewer()
    await wrapper.findAll('.q-item')[0].trigger('click')
    await flushPromises()

    await wrapper
      .findAll('button')
      .find(btn => btn.text().includes('Run'))
      .trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Failed (exit 1)')
    expect(wrapper.text()).toContain('test-failed-1.png')
  })

  it('shows the spawn error when playwright cannot be started', async () => {
    stubInvoke({ e2e_run_spec: () => rejectAsTauri('`bunx` не знайдено у PATH') })
    const wrapper = await mountViewer()
    await wrapper.findAll('.q-item')[0].trigger('click')
    await flushPromises()

    await wrapper
      .findAll('button')
      .find(btn => btn.text().includes('Run'))
      .trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('`bunx` не знайдено у PATH')
  })
})
