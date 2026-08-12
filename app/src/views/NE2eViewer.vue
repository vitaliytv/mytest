<template>
  <div class="row no-wrap full-height">
    <!-- ВИБІР ПРОЄКТУ ТА СПИСОК СЦЕНАРІЇВ -->
    <div class="col-3 column scenario-list">
      <div class="q-pa-sm row items-center no-wrap q-gutter-xs">
        <q-select
          @update:model-value="selectProject"
          :model-value="selectedProject"
          :options="projectOptions"
          :title="selectedProject"
          :label="t('e2e.project')"
          class="col"
          emit-value
          map-options
          dense
          options-dense
          outlined />
        <q-btn
          v-if="selectedProject"
          @click="removeProject(selectedProject)"
          :title="t('e2e.removeProject', { path: selectedProject })"
          icon="sym_o_close"
          size="sm"
          flat
          dense
          round />
      </div>

      <q-banner v-if="projectError" dense class="bg-negative text-white">
        {{ errorText(projectError) }}
      </q-banner>
      <q-separator />

      <q-banner v-if="listError" dense class="bg-negative text-white">
        {{ errorText(listError) }}
      </q-banner>

      <q-inner-loading :showing="loadingList" />

      <q-list v-if="scenarios.length" separator class="col scroll">
        <q-item
          v-for="scenario in scenarios"
          :key="scenario.slug"
          v-ripple
          @click="selectScenario(scenario.slug)"
          clickable
          :active="scenario.slug === selectedSlug"
          active-class="bg-primary text-white">
          <q-item-section>
            <q-item-label>{{ scenario.slug }}</q-item-label>
            <q-item-label caption :title="scenario.spec">{{ scenario.spec }}</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>

      <div v-else-if="!loadingList && !listError" class="q-pa-md text-grey-7">
        {{ selectedProject ? t('e2e.noScenarios') : t('e2e.noProject') }}
      </div>
    </div>

    <q-separator vertical />

    <!-- ОПИС СЦЕНАРІЮ ТА ПРОГІН -->
    <div class="col column scroll q-pa-md q-gutter-md">
      <div v-if="!selectedSlug" class="text-grey-7">{{ t('e2e.pickScenario') }}</div>

      <template v-else>
        <!-- ПЕРЕМИКАЧ МОВИ ОПИСУ -->
        <div class="row items-center q-gutter-md">
          <div class="text-h6">{{ selectedSlug }}</div>
          <q-space />
          <q-btn-toggle
            v-if="langOptions.length"
            @update:model-value="selectLang"
            :model-value="lang"
            :aria-label="t('e2e.featureLang')"
            :options="langOptions"
            toggle-color="primary"
            no-caps
            dense
            unelevated />
        </div>

        <!-- MARKDOWN-ОПИС -->
        <q-banner v-if="featureError" dense class="bg-negative text-white">
          {{ errorText(featureError) }}
        </q-banner>
        <q-skeleton v-else-if="loadingFeature" type="text" height="200px" />
        <!-- Опис необовʼязковий: сценарій без жодного `.feature.md` показуємо як є. -->
        <div v-else-if="!langOptions.length" class="text-grey-7">
          {{ t('e2e.noFeature', { file: `${lang}.feature.md` }) }}
        </div>
        <!-- eslint-disable-next-line vue/no-v-html — markdown-it з html:false екранує сирий HTML вводу -->
        <div v-else class="feature-md" v-html="featureHtml" />

        <!-- ЗАПУСК ТЕСТУ -->
        <div class="row items-center q-gutter-md">
          <q-btn
            @click="runSpec"
            color="primary"
            icon="sym_o_play_arrow"
            :label="t('e2e.run')"
            no-caps
            unelevated
            :loading="running"
            :disable="running" />
          <q-chip v-if="runStatus" :color="runStatus.color" text-color="white" :icon="runStatus.icon">
            {{ runStatus.label }}
          </q-chip>
        </div>

        <!-- РЕЗУЛЬТАТ ОСТАННЬОГО ПРОГОНУ -->
        <q-banner v-if="runError" dense class="bg-negative text-white">
          {{ errorText(runError) }}
        </q-banner>

        <template v-if="lastRun">
          <div class="text-caption text-grey-7">
            <div>
              {{ t('e2e.runCommand') }}: <code>{{ lastRun.command }}</code>
            </div>
            <div>
              {{ t('e2e.runCwd') }}: <code>{{ lastRun.cwd }}</code>
            </div>
          </div>

          <q-list v-if="lastRun.screenshots.length" bordered dense>
            <q-item-label header>{{ t('e2e.screenshots') }}</q-item-label>
            <q-item v-for="shot in lastRun.screenshots" :key="shot">
              <q-item-section class="text-caption">{{ shot }}</q-item-section>
            </q-item>
          </q-list>

          <q-expansion-item label="stdout" dense :default-opened="!lastRun.success">
            <pre class="run-output">{{ lastRun.stdout || '—' }}</pre>
          </q-expansion-item>
          <q-expansion-item v-if="lastRun.stderr" label="stderr" dense>
            <pre class="run-output">{{ lastRun.stderr }}</pre>
          </q-expansion-item>
        </template>
      </template>
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import { useCommandErrorText } from '../composables/use-command-error.js'
import { ADD_PROJECT_VALUE, useE2eScenarios } from '../composables/use-e2e-scenarios.js'

const { t, locale } = useI18n()
const errorText = useCommandErrorText()

const {
  projects,
  selectedProject,
  scenarios,
  selectedSlug,
  lang,
  featureHtml,
  availableLangs,
  projectError,
  listError,
  featureError,
  runError,
  loadingList,
  loadingFeature,
  running,
  lastRun,
  loadProjects,
  removeProject,
  selectProject,
  selectScenario,
  selectLang,
  runSpec
  // Опис сценарію стартує мовою інтерфейсу і слідує за її перемиканням.
} = useE2eScenarios({ preferredLang: locale, pickerTitle: computed(() => t('e2e.pickerTitle')) })

// Пункт «Додати проєкт…» живе в тому ж списку, тож випадайка лишається одним елементом UI.
const projectOptions = computed(() => [
  ...projects.value.map(item => ({ label: item.label, value: item.path })),
  { label: t('e2e.addProject'), value: ADD_PROJECT_VALUE }
])

const langOptions = computed(() => availableLangs.value.map(value => ({ label: value, value })))

const runStatus = computed(() => {
  if (running.value) return { color: 'grey-7', icon: 'sym_o_hourglass_top', label: t('e2e.running') }
  if (!lastRun.value) return null
  if (lastRun.value.success) return { color: 'positive', icon: 'sym_o_check_circle', label: t('e2e.passed') }

  const { exitCode } = lastRun.value
  const label =
    exitCode === null || exitCode === undefined ? t('e2e.failedBySignal') : t('e2e.failedWithCode', { code: exitCode })
  return { color: 'negative', icon: 'sym_o_error', label }
})

onMounted(loadProjects)
</script>

<style scoped lang="scss">
// Фон беремо з Quasar-змінних, а не з утиліти `bg-grey-*`: застосунок працює
// в режимі `dark: 'auto'`, і жорстко світлий фон дає нечитабельний текст у темній темі.
.scenario-list {
  min-width: 200px;
  background: var(--q-color-list-bg, rgb(0 0 0 / 4%));
}

// `.feature-md` — єдине місце, де рендериться чужий markdown, тож заголовки/відступи
// задаємо тут: Quasar-reset лишає h1-h6 і списки без розмірів і margin.
.feature-md {
  overflow-wrap: anywhere;

  :deep(h1) {
    margin: 0 0 12px;
    font-size: 1.6rem;
    line-height: 1.3;
  }

  :deep(h2) {
    margin: 20px 0 8px;
    font-size: 1.25rem;
    line-height: 1.3;
  }

  :deep(h3) {
    margin: 16px 0 6px;
    font-size: 1.05rem;
  }

  :deep(p) {
    margin: 0 0 10px;
  }

  :deep(ul),
  :deep(ol) {
    margin: 0 0 10px;
    padding-left: 24px;
    list-style: revert;
  }

  :deep(pre),
  :deep(code) {
    white-space: pre-wrap;
  }

  :deep(pre) {
    padding: 8px;
    background: rgb(128 128 128 / 15%);
    border-radius: 4px;
  }
}

.run-output {
  max-height: 320px;
  overflow: auto;
  font-size: 12px;
  white-space: pre-wrap;
}
</style>
