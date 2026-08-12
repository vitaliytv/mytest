/**
 * Український каталог перекладу — базова локаль і `fallbackLocale` застосунку.
 * Набір ключів тут є контрактом: `en.js` і `tr.js` мають рівно ті самі ключі.
 * Гілка `errors.*` індексується кодами, які повертає Rust (`CommandError.code`).
 */
export default {
  lang: {
    label: 'Мова інтерфейсу',
    uk: 'Українська',
    en: 'English',
    tr: 'Türkçe'
  },

  e2e: {
    project: 'Проєкт',
    addProject: '+ Додати проєкт…',
    removeProject: 'Прибрати {path} зі списку',
    pickerTitle: 'Каталог Playwright-проєкту',
    noProject: 'Додай Playwright-проєкт у випадайці вгорі',
    noScenarios: 'Сценаріїв не знайдено',
    pickScenario: 'Обери сценарій зі списку зліва',
    noFeature: 'Опису немає — додай {file} поруч зі спекою',
    featureLang: 'Мова опису',
    run: 'Запустити',
    running: 'Виконується…',
    passed: 'Пройдено',
    failedWithCode: 'Провалено (код {code})',
    failedBySignal: 'Провалено (перервано сигналом)',
    runCommand: 'Команда',
    runCwd: 'Каталог',
    screenshots: 'Скріншоти падіння'
  },

  errors: {
    projectPathNotAbsolute: 'Шлях до проєкту має бути абсолютним: {path}',
    projectDirMissing: 'Каталог не існує: {path}',
    notPlaywrightProject:
      'У {path} немає playwright.config.* — обери каталог самого Playwright-проєкту (напр. <репо>/site)',
    projectNotRegistered: 'Проєкт не зареєстрований: {path}',
    configDirUnknown: 'Не вдалося визначити конфіг-каталог застосунку: {reason}',
    configDirNotCreated: 'Не вдалося створити {path}: {reason}',
    settingsNotSaved: 'Не вдалося зберегти список проєктів: {reason}',
    testDirMissing: 'Каталогу {path} не існує — перевір testDir у playwright.config.*',
    scenarioNotFound: 'Сценарій не знайдено: {slug}',
    unsupportedLang: 'Непідтримувана мова: {lang} (доступні: {supported})',
    featurePathUnknown: 'Не вдалося визначити файл опису для {spec}',
    featureMissing: 'Немає опису {path}',
    featureUnreadable: 'Не вдалося прочитати {path}: {reason}',
    runTimeout: 'Прогін не завершився за {seconds} с і був перерваний',
    bunxNotFound: 'bunx не знайдено у PATH — постав bun і виконай bun install у каталозі проєкту',
    playwrightSpawnFailed: 'Не вдалося запустити playwright: {reason}',
    openUrlFailed: 'Не вдалося відкрити посилання: {reason}',
    unknown: 'Невідома помилка: {reason}'
  }
}
