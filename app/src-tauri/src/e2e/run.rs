//! Запуск одного Playwright-сценарію у вибраному проєкті і збір результату прогону.
//! Процес запускається асинхронно (`tokio`), тож UI-потік не блокується; назовні віддається
//! фінальний результат — код виходу, stdout/stderr і скріншоти, які Playwright записав
//! у `test-results/` під час саме цього прогону.

use std::path::Path;
use std::time::{Duration, SystemTime};

use serde::Serialize;

/// Верхня межа одного прогону — без неї зависла збірка/`webServer` лишає UI у стані «Running» назавжди.
const RUN_TIMEOUT: Duration = Duration::from_secs(600);

/// Запас на грубу гранулярність mtime: файл, створений на старті прогону, не має відсіятись.
const MTIME_SLACK: Duration = Duration::from_secs(2);

/// Результат прогону одного `spec.js`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RunOutcome {
    /// Команда так, як вона була виконана — щоб її можна було повторити вручну в терміналі.
    pub command: String,
    /// Робочий каталог прогону — каталог Playwright-проєкту.
    pub cwd: String,
    /// Код виходу; `None` — процес убито сигналом.
    pub exit_code: Option<i32>,
    /// `true` лише за нульового коду виходу.
    pub success: bool,
    pub stdout: String,
    pub stderr: String,
    /// Абсолютні шляхи до знімків екрана, записаних під час цього прогону (порожньо, якщо тест пройшов).
    pub screenshots: Vec<String>,
}

/// Аргумент Playwright для сценарію — шлях відносно каталогу проєкту.
pub fn spec_arg(slug: &str) -> String {
    format!("e2e/{slug}/spec.js")
}

/// Людиночитний рядок команди для показу в UI.
pub fn command_line(slug: &str) -> String {
    format!("bunx playwright test {}", spec_arg(slug))
}

/// Збирає `.png` з `test-results`, змінені не раніше за `since` — тобто саме цим прогоном.
/// Відсутній каталог — не помилка: Playwright створює його лише коли є що записати.
pub fn collect_screenshots(test_results_dir: &Path, since: SystemTime) -> Vec<String> {
    let cutoff = since.checked_sub(MTIME_SLACK).unwrap_or(since);
    let mut found = Vec::new();
    let mut stack = vec![test_results_dir.to_path_buf()];

    while let Some(dir) = stack.pop() {
        let Ok(entries) = std::fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                stack.push(path);
                continue;
            }
            if path.extension().and_then(|e| e.to_str()) != Some("png") {
                continue;
            }
            let modified = entry.metadata().and_then(|m| m.modified()).ok();
            if modified.is_some_and(|m| m >= cutoff) {
                found.push(path.display().to_string());
            }
        }
    }

    found.sort();
    found
}

/// Запускає `bunx playwright test e2e/<slug>/spec.js` у `project_dir` і повертає результат прогону.
pub async fn run_spec(project_dir: &Path, slug: &str) -> Result<RunOutcome, String> {
    super::project::validate_slug(slug)?;

    if !project_dir.is_dir() {
        return Err(format!(
            "каталог {} не існує — перевір шлях до проєкту",
            project_dir.display()
        ));
    }

    let started_at = SystemTime::now();
    let output = tokio::time::timeout(
        RUN_TIMEOUT,
        tokio::process::Command::new("bunx")
            .args(["playwright", "test", &spec_arg(slug)])
            .current_dir(project_dir)
            // Без kill_on_drop таймаут лише кидає майбутнє, а playwright (і піднятий ним
            // vite-webServer) лишається жити сиротою до перезапуску застосунку.
            .kill_on_drop(true)
            .output(),
    )
    .await
    .map_err(|_| {
        format!(
            "прогін не завершився за {} с і був перерваний",
            RUN_TIMEOUT.as_secs()
        )
    })?
    .map_err(|e| match e.kind() {
        std::io::ErrorKind::NotFound => {
            "`bunx` не знайдено у PATH — постав bun і виконай `bun install` у каталозі проєкту"
                .to_owned()
        }
        _ => format!("не вдалося запустити playwright: {e}"),
    })?;

    Ok(RunOutcome {
        command: command_line(slug),
        cwd: project_dir.display().to_string(),
        exit_code: output.status.code(),
        success: output.status.success(),
        stdout: String::from_utf8_lossy(&output.stdout).into_owned(),
        stderr: String::from_utf8_lossy(&output.stderr).into_owned(),
        screenshots: collect_screenshots(&project_dir.join("test-results"), started_at),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Записує файл, створивши батьківські каталоги.
    fn write_file(path: &Path) {
        std::fs::create_dir_all(path.parent().unwrap()).unwrap();
        std::fs::write(path, "png").unwrap();
    }

    #[test]
    fn spec_arg_is_relative_to_project_root() {
        assert_eq!(spec_arg("notify-plan"), "e2e/notify-plan/spec.js");
        assert_eq!(
            command_line("notify-plan"),
            "bunx playwright test e2e/notify-plan/spec.js"
        );
    }

    #[test]
    fn missing_test_results_dir_yields_no_screenshots() {
        let tmp = tempfile::tempdir().unwrap();
        assert_eq!(
            collect_screenshots(&tmp.path().join("test-results"), SystemTime::now()),
            Vec::<String>::new()
        );
    }

    #[test]
    fn collects_nested_png_files_sorted() {
        let tmp = tempfile::tempdir().unwrap();
        let a = tmp
            .path()
            .join("e2e-notify-plan-spec-a-chromium/test-failed-1.png");
        let b = tmp
            .path()
            .join("e2e-notify-plan-spec-b-chromium/retry1/test-failed-1.png");
        write_file(&a);
        write_file(&b);

        let found = collect_screenshots(tmp.path(), SystemTime::now());

        assert_eq!(
            found,
            vec![a.display().to_string(), b.display().to_string()]
        );
    }

    #[test]
    fn ignores_non_png_artifacts() {
        let tmp = tempfile::tempdir().unwrap();
        write_file(&tmp.path().join("run/trace.zip"));
        write_file(&tmp.path().join("run/video.webm"));

        assert_eq!(
            collect_screenshots(tmp.path(), SystemTime::now()),
            Vec::<String>::new()
        );
    }

    #[test]
    fn ignores_screenshots_older_than_the_run() {
        let tmp = tempfile::tempdir().unwrap();
        write_file(&tmp.path().join("stale/test-failed-1.png"));

        let started_much_later = SystemTime::now() + Duration::from_secs(3600);

        assert_eq!(
            collect_screenshots(tmp.path(), started_much_later),
            Vec::<String>::new()
        );
    }

    #[tokio::test]
    async fn run_spec_rejects_invalid_slug_before_touching_fs() {
        assert!(run_spec(Path::new("/nonexistent"), "../etc").await.is_err());
    }

    #[tokio::test]
    async fn run_spec_reports_missing_project_dir() {
        let tmp = tempfile::tempdir().unwrap();
        let missing = tmp.path().join("site");

        let err = run_spec(&missing, "notify-plan").await.unwrap_err();

        assert!(err.contains(&missing.display().to_string()), "{err}");
    }
}
