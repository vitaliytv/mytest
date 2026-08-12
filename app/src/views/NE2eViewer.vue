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
          label="Проєкт"
          class="col"
          emit-value
          map-options
          dense
          options-dense
          outlined />
        <q-btn
          v-if="selectedProject"
          @click="removeProject(selectedProject)"
          :title="`Прибрати ${selectedProject} зі списку`"
          icon="sym_o_close"
          size="sm"
          flat
          dense
          round />
      </div>

      <q-banner v-if="projectError" dense class="bg-negative text-white">
        {{ projectError }}
      </q-banner>
      <q-separator />

      <q-banner v-if="listError" dense class="bg-negative text-white">
        {{ listError }}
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
        {{ selectedProject ? 'Сценаріїв не знайдено' : 'Додай Playwright-проєкт у випадайці вгорі' }}
      </div>
    </div>

    <q-separator vertical />

    <!-- ОПИС СЦЕНАРІЮ ТА ПРОГІН -->
    <div class="col column scroll q-pa-md q-gutter-md">
      <div v-if="!selectedSlug" class="text-grey-7">Обери сценарій зі списку зліва</div>

      <template v-else>
        <!-- ПЕРЕМИКАЧ МОВИ ОПИСУ -->
        <div class="row items-center q-gutter-md">
          <div class="text-h6">{{ selectedSlug }}</div>
          <q-space />
          <q-btn-toggle
            v-if="langOptions.length"
            @update:model-value="selectLang"
            :model-value="lang"
            :options="langOptions"
            toggle-color="primary"
            no-caps
            dense
            unelevated />
        </div>

        <!-- MARKDOWN-ОПИС -->
        <q-banner v-if="featureError" dense class="bg-negative text-white">
          {{ featureError }}
        </q-banner>
        <q-skeleton v-else-if="loadingFeature" type="text" height="200px" />
        <!-- Опис необовʼязковий: сценарій без жодного `.feature.md` показуємо як є. -->
        <div v-else-if="!langOptions.length" class="text-grey-7">
          Опису немає — додай <code>uk.feature.md</code> поруч зі спекою
        </div>
        <!-- eslint-disable-next-line vue/no-v-html — markdown-it з html:false екранує сирий HTML вводу -->
        <div v-else class="feature-md" v-html="featureHtml" />

        <!-- ЗАПУСК ТЕСТУ -->
        <div class="row items-center q-gutter-md">
          <q-btn
            @click="runSpec"
            color="primary"
            icon="sym_o_play_arrow"
            label="Run"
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
          {{ runError }}
        </q-banner>

        <template v-if="lastRun">
          <div class="text-caption text-grey-7">
            <code>{{ lastRun.command }}</code> у <code>{{ lastRun.cwd }}</code>
          </div>

          <q-list v-if="lastRun.screenshots.length" bordered dense>
            <q-item-label header>Скріншоти падіння</q-item-label>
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
import { useE2eScenarios } from '../composables/use-e2e-scenarios.js'

const {
  projectOptions,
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
} = useE2eScenarios()

const langOptions = computed(() => availableLangs.value.map(value => ({ label: value, value })))

const runStatus = computed(() => {
  if (running.value) return { color: 'grey-7', icon: 'sym_o_hourglass_top', label: 'Running…' }
  if (!lastRun.value) return null
  return lastRun.value.success
    ? { color: 'positive', icon: 'sym_o_check_circle', label: 'Passed' }
    : { color: 'negative', icon: 'sym_o_error', label: `Failed (exit ${lastRun.value.exitCode ?? 'signal'})` }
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
