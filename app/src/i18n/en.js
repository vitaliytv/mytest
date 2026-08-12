/**
 * English UI catalogue. Keys mirror `uk.js` one-to-one; `errors.*` is indexed by the
 * `CommandError.code` values the Rust commands return.
 */
export default {
  lang: {
    label: 'Interface language',
    uk: 'Українська',
    en: 'English',
    tr: 'Türkçe'
  },

  e2e: {
    project: 'Project',
    addProject: '+ Add a project…',
    removeProject: 'Remove {path} from the list',
    pickerTitle: 'Playwright project directory',
    noProject: 'Add a Playwright project from the dropdown above',
    noScenarios: 'No scenarios found',
    pickScenario: 'Pick a scenario from the list on the left',
    noFeature: 'No description — add {file} next to the spec',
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
    projectPathNotAbsolute: 'The project path must be absolute: {path}',
    projectDirMissing: 'Directory does not exist: {path}',
    notPlaywrightProject:
      'No playwright.config.* in {path} — pick the Playwright project directory itself (e.g. <repo>/site)',
    projectNotRegistered: 'Project is not registered: {path}',
    configDirUnknown: 'Could not determine the app config directory: {reason}',
    configDirNotCreated: 'Could not create {path}: {reason}',
    settingsNotSaved: 'Could not save the project list: {reason}',
    testDirMissing: 'Directory {path} does not exist — check testDir in playwright.config.*',
    scenarioNotFound: 'Scenario not found: {slug}',
    unsupportedLang: 'Unsupported language: {lang} (available: {supported})',
    featurePathUnknown: 'Could not work out the description file for {spec}',
    featureMissing: 'No description at {path}',
    featureUnreadable: 'Could not read {path}: {reason}',
    runTimeout: 'The run did not finish within {seconds} s and was aborted',
    bunxNotFound: 'bunx not found in PATH — install bun and run bun install in the project directory',
    playwrightSpawnFailed: 'Could not start playwright: {reason}',
    openUrlFailed: 'Could not open the link: {reason}',
    unknown: 'Unknown error: {reason}'
  }
}
