import '@quasar/extras/material-symbols-outlined/material-symbols-outlined.css'
import { Quasar, Dialog, Notify } from 'quasar'
// Default-імпорт самого набору іконок, а не його назва рядком: рядок лишає `$q.iconSet`
// невизначеним, і компоненти, що читають вбудовані іконки (QTabs і подібні),
// падають у render на кшталт `$q.iconSet.tabs is undefined`.
import iconSet from 'quasar/icon-set/material-symbols-outlined'
import './app.scss'
import App from './App.vue'
import { QUASAR_LANGS, detectLocale } from './composables/use-locale.js'
import { createAppI18n } from './i18n/index.js'

// Мову визначаємо ДО створення застосунку: і vue-i18n, і мовний пакет Quasar мають
// стартувати з однієї локалі, інакше перший кадр показує змішані мови.
const locale = detectLocale()

createApp(App)
  .use(createAppI18n(locale))
  .use(Quasar, {
    config: {
      dark: 'auto'
    },
    plugins: { Dialog, Notify },
    iconSet,
    lang: QUASAR_LANGS[locale]
  })
  .mount('#app')
