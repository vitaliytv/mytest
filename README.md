Temporary inline LEFT fixture line one.
Temporary inline LEFT fixture line two.
Tauri v2 + Vue 3 + Quasar starter (desktop only: macOS/Windows/Linux).

## Розробка

```sh
bun install
bun run start
```

### Екран E2E

Показує сценарії Playwright із зовнішніх проєктів і запускає їх.

Проєкти додаються прямо в застосунку: у випадайці «Проєкт» обери
**+ Додати проєкт…** і вкажи каталог, у якому лежить `playwright.config.*`
(наприклад `~/www/efes/manager/site`, а не корінь репозиторію). Список і
вибраний проєкт зберігаються між запусками, тож у випадайці можна тримати
кілька проєктів і перемикатися між ними. Хрестик поруч прибирає проєкт зі
списку — сам каталог на диску не чіпається.

Очікувана розкладка сценаріїв усередині проєкту:

```text
<проєкт>/playwright.config.js
<проєкт>/e2e/<slug>/spec.js
<проєкт>/e2e/<slug>/{uk,en,tr}.feature.md
```

Запуск тесту виконує `bunx playwright test e2e/<slug>/spec.js` у каталозі
проєкту, тож там уже мають стояти залежності (`bun install`) і браузер
Playwright — застосунок їх не встановлює, лише повідомляє про помилку.

Список проєктів лежить у `e2e-projects.json` у конфіг-каталозі застосунку
(macOS: `~/Library/Application Support/<bundle id>/`) і водночас є allowlist —
бекенд читає й запускає лише те, що ти сам додав через діалог.

## Тести

```sh
bun run test        # Vitest (frontend)
bun run test:rust   # cargo test (src-tauri)
bun run test:all
```
