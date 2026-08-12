<template>
  <q-layout view="hHh lpR fFf">
    <q-header elevated class="bg-primary text-white">
      <q-toolbar>
        <q-toolbar-title>mytest</q-toolbar-title>
      </q-toolbar>

      <!-- ПЕРЕМИКАЧ ЕКРАНІВ (роутера в застосунку немає) -->
      <q-tabs v-model="tab" no-caps align="left" dense>
        <q-tab name="home" label="Home" />
        <q-tab name="e2e" label="E2E" />
      </q-tabs>
    </q-header>

    <q-page-container>
      <q-page :class="tab === 'home' ? 'flex flex-center column q-gutter-md' : ''">
        <!-- СТАРТОВИЙ ЕКРАН -->
        <template v-if="tab === 'home'">
          <div class="text-h5">Welcome to mytest</div>
          <div class="text-body2 text-grey">Tauri v2 + Vue 3 + Quasar starter</div>
          <q-btn @click="setTitle" color="primary" label="Set window title" />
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
import NE2eViewer from './views/NE2eViewer.vue'

useUpdater()

const tab = ref('home')

/**
 * Демо-виклик Rust-команди: перейменовує вікно застосунку.
 * @returns {Promise<void>}
 */
async function setTitle() {
  await invoke('app_set_title', { title: 'mytest — hello!' })
}
</script>
