<template>
  <q-layout view="hHh lpR fFf">
    <q-header elevated class="bg-primary text-white">
      <q-toolbar>
        <q-toolbar-title>mytest</q-toolbar-title>
      </q-toolbar>
    </q-header>

    <q-page-container>
      <q-page class="flex flex-center column q-gutter-md">
        <div class="text-h5">Welcome to mytest</div>
        <div class="text-body2 text-grey">Tauri v2 + Vue 3 + Quasar starter</div>
        <q-btn color="primary" label="Set window title" @click="setTitle" />
      </q-page>
    </q-page-container>
  </q-layout>
</template>

<script setup>
import { invoke } from '@tauri-apps/api/core'
import { useUpdater } from '@7n/tauri-components/vue'

useUpdater()

async function setTitle() {
  await invoke('app_set_title', { title: 'mytest — hello!' })
}
</script>
