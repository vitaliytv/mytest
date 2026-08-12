/**
 * English UI catalogue. Keys mirror `uk.js` one-to-one; `errors.*` is indexed by the
 * `CommandError.code` values the Rust commands return.
 */
export default {
  app: {
    tabs: {
      home: 'Home',
      e2e: 'E2E'
    },
    welcome: 'Welcome to mytest',
    subtitle: 'Tauri v2 + Vue 3 + Quasar starter',
    setTitle: 'Set window title',
    windowTitle: 'mytest — hello!'
  },

  lang: {
    label: 'Interface language',
    uk: 'Українська',
    en: 'English',
    tr: 'Türkçe'
  },

  e2e: {
    repoUnknown: 'The manager repository is not configured',
    noScenarios: 'No scenarios found',
    pickScenario: 'Pick a scenario from the list on the left',
    featureLang: 'Description language',
    run: 'Run',
    running: 'Running…',
    passed: 'Passed',
    failedWithCode: 'Failed (exit {code})',
    failedBySignal: 'Failed (killed by signal)',
    runCommand: 'Command',
    runCwd: 'Directory',
    screenshots: 'Failure screenshots'
  },

  errors: {
    repoNotConfigured: '{env} is not set — point it at the absolute path of the manager repository',
    repoNotAbsolute: '{env} must be an absolute path, got: {value}',
    invalidSlug: 'Invalid scenario slug: {slug}',
    unsupportedLang: 'Unsupported language: {lang} (available: {supported})',
    featureUnreadable: 'Could not read {path}: {reason}',
    scenarioDirUnreadable: 'Could not read {path}: {reason} — check the path to the manager repository',
    siteDirMissing: 'Directory {path} does not exist — check the path to the manager repository',
    runTimeout: 'The run did not finish within {seconds} s and was aborted',
    bunxNotFound: 'bunx not found in PATH — install bun and run bun install in manager/site',
    playwrightSpawnFailed: 'Could not start playwright: {reason}',
    openUrlFailed: 'Could not open the link: {reason}',
    unknown: 'Unknown error: {reason}'
  }
}
