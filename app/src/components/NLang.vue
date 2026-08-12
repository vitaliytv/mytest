<template>
  <q-btn-dropdown :label="currentLabel" :aria-label="t('lang.label')" icon="sym_o_language" flat no-caps dense>
    <q-list>
      <q-item
        v-for="option in localeOptions"
        :key="option.value"
        v-close-popup
        @click="setLocale(option.value)"
        clickable
        :active="option.value === locale"
        active-class="text-primary">
        <q-item-section>{{ option.label }}</q-item-section>
      </q-item>
    </q-list>
  </q-btn-dropdown>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import { useLocale } from '../composables/use-locale.js'

const { t } = useI18n()
const { locale, localeOptions, setLocale } = useLocale()

const currentLabel = computed(
  () => localeOptions.value.find(option => option.value === locale.value)?.label ?? locale.value
)
</script>
