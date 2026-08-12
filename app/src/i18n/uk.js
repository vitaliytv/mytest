/**
 * Український каталог перекладу — базова локаль і `fallbackLocale` застосунку.
 * Набір ключів тут є контрактом: `en.js` і `tr.js` мають рівно ті самі ключі.
 * Гілка `errors.*` індексується кодами, які повертає Rust (`CommandError.code`).
 */
export default {
  app: {
    tabs: {
      home: 'Головна',
      e2e: 'E2E'
    },
    welcome: 'Вітаємо в mytest',
    subtitle: 'Стартовий проєкт на Tauri v2 + Vue 3 + Quasar',
    setTitle: 'Змінити заголовок вікна',
    windowTitle: 'mytest — привіт!'
  },

  lang: {
    label: 'Мова інтерфейсу',
    uk: 'Українська',
    en: 'English',
    tr: 'Türkçe'
  },

  e2e: {
    repoUnknown: 'Репозиторій manager не налаштовано',
    noScenarios: 'Сценаріїв не знайдено',
    pickScenario: 'Обери сценарій зі списку зліва',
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
    repoNotConfigured: '{env} не задано — вкажи абсолютний шлях до репозиторію manager',
    repoNotAbsolute: '{env} має бути абсолютним шляхом, отримано: {value}',
    invalidSlug: 'Некоректний slug сценарію: {slug}',
    unsupportedLang: 'Непідтримувана мова: {lang} (доступні: {supported})',
    featureUnreadable: 'Не вдалося прочитати {path}: {reason}',
    scenarioDirUnreadable: 'Не вдалося прочитати {path}: {reason} — перевір шлях до репозиторію manager',
    siteDirMissing: 'Каталог {path} не існує — перевір шлях до репозиторію manager',
    runTimeout: 'Прогін не завершився за {seconds} с і був перерваний',
    bunxNotFound: 'bunx не знайдено у PATH — постав bun і виконай bun install у manager/site',
    playwrightSpawnFailed: 'Не вдалося запустити playwright: {reason}',
    openUrlFailed: 'Не вдалося відкрити посилання: {reason}',
    unknown: 'Невідома помилка: {reason}'
  }
}
