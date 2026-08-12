<template>
  <q-layout view="hHh lpR fFf">
    <q-header elevated class="bg-primary text-white">
      <q-toolbar>
        <q-toolbar-title>mytest</q-toolbar-title>
        <!-- ПЕРЕМИКАЧ МОВИ ІНТЕРФЕЙСУ -->
        <n-lang />
      </q-toolbar>

      <!-- ПЕРЕМИКАЧ ЕКРАНІВ (роутера в застосунку немає) -->
      <q-tabs v-model="tab" no-caps align="left" dense>
        <q-tab name="home" :label="t('app.tabs.home')" />
        <q-tab name="e2e" :label="t('app.tabs.e2e')" />
      </q-tabs>
    </q-header>

    <q-page-container>
      <q-page :class="tab === 'home' ? 'flex flex-center column q-gutter-md' : ''">
        <!-- СТАРТОВИЙ ЕКРАН -->
        <template v-if="tab === 'home'">
          <div class="text-h5">{{ t('app.welcome') }}</div>
          <div class="text-body2 text-grey">{{ t('app.subtitle') }}</div>
          <q-btn @click="setTitle" color="primary" :label="t('app.setTitle')" />
        </template>

        <!-- ПЕРЕГЛЯД E2E-СЦЕНАРІЇВ PLAYWRIGHT -->
        <n-e2e-viewer v-else />
      </q-page>
    </q-page-container>
  </q-layout>
</template>

<script setup>
import { invoke } from '@tauri-apps/api/core'
import { useUpdater } from '@7n/tauri-components/vue'
import { useI18n } from 'vue-i18n'
import NLang from './components/NLang.vue'
import NE2eViewer from './views/NE2eViewer.vue'

useUpdater()

const { t } = useI18n()

const tab = ref('home')

/**
 * Демо-виклик Rust-команди: перейменовує вікно застосунку мовою інтерфейсу.
 * @returns {Promise<void>}
 */
async function setTitle() {
  await invoke('app_set_title', { title: t('app.windowTitle') })
}
</script>
