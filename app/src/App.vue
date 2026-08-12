<template>
  <q-layout view="hHh lpR fFf">
    <q-header elevated class="bg-primary text-white">
      <q-toolbar>
        <q-toolbar-title>mytest</q-toolbar-title>
        <!-- ПЕРЕМИКАЧ МОВИ ІНТЕРФЕЙСУ -->
        <n-lang />
      </q-toolbar>
    </q-header>

    <q-page-container>
      <!-- ПЕРЕГЛЯД E2E-СЦЕНАРІЇВ PLAYWRIGHT — єдиний екран застосунку -->
      <q-page>
        <n-e2e-viewer />
      </q-page>
    </q-page-container>
  </q-layout>
</template>

<script setup>
import { useUpdater } from '@7n/tauri-components/vue'
import NLang from './components/NLang.vue'
import NE2eViewer from './views/NE2eViewer.vue'

useUpdater()
</script>
