---
type: JS Module
title: index.js
resource: app/src/i18n/index.js
docgen:
  crc: cc591ca4
  model: omlx/gemma-4-e2b-it-4bit
  tier: local-min
  score: 70
---

## Огляд

Конфігурація vue-i18n: перелік підтримуваних локалей, резолв коду локалі й фабрика інстансу.
Модуль навмисно не читає ані `localStorage`, ані `navigator` — усі побічні ефекти вибору мови
зібрані в `composables/use-locale.js`, тому цей резолв лишається чистою функцією.

## Публічний API

- SUPPORTED_LOCALES — Локалі з повним перекладом інтерфейсу; порядок — це й порядок у перемикачі мов.
- FALLBACK_LOCALE — Локаль, якою показуємо інтерфейс, коли жодна з бажаних не підтримується.
- MESSAGES — Каталоги перекладу за кодом локалі.
- resolveLocale — Обирає першу підтримувану локаль зі списку бажаних, зводячи теги на кшталт `uk-UA` до `uk`.
- createAppI18n — Створює інстанс vue-i18n у Composition-режимі (`legacy: false`).

## Сценарії використання

- `app/src/i18n/index.test.js` (resolveLocale; translation catalogues) — accepts a supported locale as is; drops the region of a BCP 47 tag; takes the first supported candidate and ignores unsupported ones; falls back when nothing matches; skips non-string candidates instead of throwing; ще 4

## Гарантії поведінки

- Власних операцій запису (ФС/БД) у файлі немає; виклики імпортованих модулів можуть писати.
