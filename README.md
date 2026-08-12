# mytest

Tauri v2 + Vue 3 + Quasar starter (desktop only: macOS/Windows/Linux).

## Розробка

```sh
bun install
bun run start
```

### Екран E2E

Показує сценарії Playwright із зовнішнього репозиторію `manager`
(`<репо>/site/e2e/<slug>/{uk,en,tr}.feature.md` + `spec.js`) і запускає їх.
Шлях до репозиторію задається змінною оточення — без неї екран покаже помилку
замість списку:

```sh
MYTEST_MANAGER_REPO=/абсолютний/шлях/до/manager bun run start
```

Запуск тесту виконує `bunx playwright test e2e/<slug>/spec.js` у `<репо>/site`,
тож там уже мають стояти залежності (`bun install`) і браузер Playwright —
застосунок їх не встановлює, лише повідомляє про помилку.

## Тести

```sh
bun run test        # Vitest (frontend)
bun run test:rust   # cargo test (src-tauri)
bun run test:all
```
