import '@quasar/extras/material-symbols-outlined/material-symbols-outlined.css'
import { Quasar, Dialog, Notify } from 'quasar'
// Default-імпорт самого набору іконок, а не його назва рядком: рядок лишає `$q.iconSet`
// невизначеним, і компоненти, що читають вбудовані іконки (QTabs і подібні),
// падають у render на кшталт `$q.iconSet.tabs is undefined`.
import iconSet from 'quasar/icon-set/material-symbols-outlined'
import './app.scss'
import App from './App.vue'

createApp(App)
  .use(Quasar, {
    config: {
      dark: 'auto'
    },
    plugins: { Dialog, Notify },
    iconSet
  })
  .mount('#app')
