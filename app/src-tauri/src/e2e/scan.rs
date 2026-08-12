//! Пошук e2e-сценаріїв у каталозі `testDir` Playwright-проєкту.
//!
//! Сценарій — це один тест-файл, який підхопив би сам Playwright: або `<slug>/spec.js`
//! (конвенція репозиторіїв nitra, де поруч лежать `<lang>.feature.md`), або звичайний
//! `<name>.spec.js` / `<name>.test.ts`. Опис українською/англійською/турецькою — річ
//! необовʼязкова: без нього сценарій усе одно в списку, просто без тексту.
//!
//! Знайдений тут `spec` (шлях відносно каталогу проєкту) — єдине, що потім потрапляє в
//! аргументи `playwright test` і в `fs::read_to_string`. UI оперує лише `slug`, який
//! зіставляється з результатом цього сканування, тож рядок із фронтенду ніколи не стає шляхом.

use std::path::{Path, PathBuf};

use serde::Serialize;

use crate::error::CommandError;

use super::project::{validate_lang, LANGS};

/// Розширення тест-файлів із дефолтного `testMatch` Playwright.
const TEST_EXTENSIONS: [&str; 8] = ["js", "mjs", "cjs", "jsx", "ts", "mts", "cts", "tsx"];

/// Інфікси тест-файлів із дефолтного `testMatch` Playwright: `*.spec.*` і `*.test.*`.
const TEST_INFIXES: [&str; 2] = ["spec", "test"];

/// Каталоги, у які не заходимо: там лежать залежності й артефакти прогонів, а не сценарії.
const SKIPPED_DIRS: [&str; 4] = ["node_modules", "test-results", "playwright-report", "dist"];

/// Межа заглиблення від `testDir` — страховка від петель за посиланнями і чужих дерев.
const MAX_DEPTH: usize = 6;

/// Один e2e-сценарій проєкту.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Scenario {
    /// Ідентифікатор сценарію в UI, виведений зі шляху (`notify-plan`, `auth/login`).
    pub slug: String,
    /// Шлях до тест-файлу відносно каталогу проєкту — саме він іде в `playwright test`.
    pub spec: String,
    /// Мови, для яких реально існує опис (підмножина [`LANGS`]; порожньо — опису немає).
    pub langs: Vec<String>,
}

/// Ім'я файлу без хвоста `.spec.<ext>`/`.test.<ext>`; `None` — файл не тест.
/// Порожній рядок означає файл, названий рівно `spec.js` — сценарій із іменем каталогу.
fn test_stem(file_name: &str) -> Option<&str> {
    TEST_INFIXES.iter().find_map(|infix| {
        TEST_EXTENSIONS.iter().find_map(|ext| {
            let head = file_name.strip_suffix(&format!("{infix}.{ext}"))?;
            // Без крапки перед інфіксом це просто схоже ім'я (`my-spec.js`), а не тест.
            if head.is_empty() {
                Some(head)
            } else {
                head.strip_suffix('.')
            }
        })
    })
}

/// Сегменти шляху як рядки — усе, що не звичайне ім'я, відкидаємо.
fn segments(path: &Path) -> Vec<String> {
    path.components()
        .filter_map(|c| match c {
            std::path::Component::Normal(part) => part.to_str().map(str::to_owned),
            _ => None,
        })
        .collect()
}

/// Шлях до опису сценарію поруч зі спекою: `<lang>.feature.md` для `<slug>/spec.js`
/// і `<name>.<lang>.feature.md` для плаского `<name>.spec.js`.
fn feature_file(spec_abs: &Path, lang: &str) -> Option<PathBuf> {
    let parent = spec_abs.parent()?;
    let stem = spec_abs
        .file_name()
        .and_then(|n| n.to_str())
        .and_then(test_stem)?;
    Some(if stem.is_empty() {
        parent.join(format!("{lang}.feature.md"))
    } else {
        parent.join(format!("{stem}.{lang}.feature.md"))
    })
}

/// Будує сценарій із знайденого тест-файлу; `None` — шлях не розкладається на сегменти.
fn scenario_at(project: &Path, test_dir: &Path, spec_abs: &Path) -> Option<Scenario> {
    let stem = spec_abs
        .file_name()
        .and_then(|n| n.to_str())
        .and_then(test_stem)?;
    let relative = spec_abs.strip_prefix(test_dir).ok()?;

    // `<slug>/spec.js` називається каталогом, `<name>.spec.js` — власним іменем.
    let mut slug = segments(relative);
    slug.pop();
    if !stem.is_empty() {
        slug.push(stem.to_owned());
    }
    if slug.is_empty() {
        // `spec.js` просто в корені `testDir` — інших сегментів немає, беремо ім'я файлу.
        slug.push(spec_abs.file_stem()?.to_str()?.to_owned());
    }

    Some(Scenario {
        slug: slug.join("/"),
        spec: segments(spec_abs.strip_prefix(project).ok()?).join("/"),
        langs: LANGS
            .iter()
            .filter(|lang| feature_file(spec_abs, lang).is_some_and(|p| p.is_file()))
            .map(|lang| (*lang).to_owned())
            .collect(),
    })
}

/// Перелічує сценарії проєкту — тест-файли під `testDir` із його `playwright.config.*`.
pub fn list_scenarios(project: &Path) -> Result<Vec<Scenario>, CommandError> {
    let test_dir = super::config::test_dir(project);
    if !test_dir.is_dir() {
        return Err(CommandError::new("testDirMissing").with("path", test_dir.display()));
    }

    let mut scenarios = Vec::new();
    let mut stack = vec![(test_dir.clone(), 0_usize)];
    while let Some((dir, depth)) = stack.pop() {
        let Ok(entries) = std::fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
                continue;
            };
            if name.starts_with('.') || SKIPPED_DIRS.contains(&name) {
                continue;
            }
            if path.is_dir() {
                if depth < MAX_DEPTH {
                    stack.push((path, depth + 1));
                }
                continue;
            }
            if test_stem(name).is_some() {
                scenarios.extend(scenario_at(project, &test_dir, &path));
            }
        }
    }

    scenarios.sort_by(|a, b| (&a.slug, &a.spec).cmp(&(&b.slug, &b.spec)));
    // Два файли можуть дати однаковий slug (`a.spec.js` і `a.test.js`) — лишаємо перший,
    // інакше вибір у UI став би неоднозначним.
    scenarios.dedup_by(|a, b| a.slug == b.slug);
    Ok(scenarios)
}

/// Шлях до опису сценарію обраною мовою; помилка — мова невідома або файлу немає.
pub fn feature_path(
    project: &Path,
    scenario: &Scenario,
    lang: &str,
) -> Result<PathBuf, CommandError> {
    validate_lang(lang)?;
    let spec_abs = project.join(&scenario.spec);
    let path = feature_file(&spec_abs, lang)
        .ok_or_else(|| CommandError::new("featurePathUnknown").with("spec", &scenario.spec))?;
    if !path.is_file() {
        return Err(CommandError::new("featureMissing").with("path", path.display()));
    }
    Ok(path)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Проєкт із `playwright.config.js`, що вказує на `test_dir`.
    fn project_with_test_dir(test_dir: &str) -> tempfile::TempDir {
        let tmp = tempfile::tempdir().unwrap();
        std::fs::write(
            tmp.path().join("playwright.config.js"),
            format!("export default defineConfig({{ testDir: '{test_dir}' }})"),
        )
        .unwrap();
        tmp
    }

    /// Записує файл, створивши батьківські каталоги.
    fn write(root: &Path, relative: &str, content: &str) {
        let path = root.join(relative);
        std::fs::create_dir_all(path.parent().unwrap()).unwrap();
        std::fs::write(path, content).unwrap();
    }

    #[test]
    fn test_stem_accepts_playwright_test_files() {
        assert_eq!(test_stem("spec.js"), Some(""));
        assert_eq!(test_stem("test.ts"), Some(""));
        assert_eq!(
            test_stem("notify-pagination.spec.js"),
            Some("notify-pagination")
        );
        assert_eq!(test_stem("explore.test.ts"), Some("explore"));
        assert_eq!(test_stem("form.spec.tsx"), Some("form"));
    }

    #[test]
    fn test_stem_rejects_non_test_files() {
        for name in [
            "spec.md",
            "helpers.js",
            "my-spec.js",
            "uk.feature.md",
            "playwright.config.js",
        ] {
            assert_eq!(test_stem(name), None, "{name}");
        }
    }

    #[test]
    fn lists_dir_scenarios_with_their_feature_langs() {
        let tmp = project_with_test_dir("./e2e");
        write(tmp.path(), "e2e/notify-plan/spec.js", "// spec");
        write(tmp.path(), "e2e/notify-plan/uk.feature.md", "# опис");
        write(tmp.path(), "e2e/notify-plan/tr.feature.md", "# опис");

        let found = list_scenarios(tmp.path()).unwrap();

        assert_eq!(
            found,
            vec![Scenario {
                slug: "notify-plan".to_owned(),
                spec: "e2e/notify-plan/spec.js".to_owned(),
                langs: vec!["uk".to_owned(), "tr".to_owned()],
            }]
        );
    }

    #[test]
    fn lists_flat_spec_files_as_scenarios() {
        let tmp = project_with_test_dir("./tests/e2e");
        write(tmp.path(), "tests/e2e/notify-pagination.spec.js", "// spec");
        write(
            tmp.path(),
            "tests/e2e/notify-pagination.uk.feature.md",
            "# опис",
        );

        let found = list_scenarios(tmp.path()).unwrap();

        assert_eq!(
            found,
            vec![Scenario {
                slug: "notify-pagination".to_owned(),
                spec: "tests/e2e/notify-pagination.spec.js".to_owned(),
                langs: vec!["uk".to_owned()],
            }]
        );
    }

    #[test]
    fn scenario_without_any_description_is_still_listed() {
        let tmp = project_with_test_dir("./e2e");
        write(tmp.path(), "e2e/example.spec.js", "// spec");

        let found = list_scenarios(tmp.path()).unwrap();

        assert_eq!(found.len(), 1);
        assert_eq!(found[0].langs, Vec::<String>::new());
    }

    #[test]
    fn nested_dirs_become_slash_separated_slugs_sorted() {
        let tmp = project_with_test_dir("./e2e");
        write(tmp.path(), "e2e/auth/login.spec.js", "// spec");
        write(tmp.path(), "e2e/checkout/spec.js", "// spec");

        let found = list_scenarios(tmp.path()).unwrap();

        assert_eq!(
            found.iter().map(|s| s.slug.as_str()).collect::<Vec<_>>(),
            vec!["auth/login", "checkout"]
        );
    }

    #[test]
    fn falls_back_to_project_dir_when_config_has_no_test_dir() {
        let tmp = tempfile::tempdir().unwrap();
        write(tmp.path(), "playwright.config.js", "export default {}");
        write(tmp.path(), "smoke.spec.js", "// spec");

        let found = list_scenarios(tmp.path()).unwrap();

        assert_eq!(found.len(), 1);
        assert_eq!(found[0].spec, "smoke.spec.js");
    }

    #[test]
    fn skips_dependencies_artifacts_and_hidden_dirs() {
        let tmp = project_with_test_dir("./e2e");
        write(tmp.path(), "e2e/node_modules/dep/a.spec.js", "// spec");
        write(tmp.path(), "e2e/test-results/b.spec.js", "// spec");
        write(tmp.path(), "e2e/.cache/c.spec.js", "// spec");
        write(tmp.path(), "e2e/real.spec.js", "// spec");

        let found = list_scenarios(tmp.path()).unwrap();

        assert_eq!(
            found.iter().map(|s| s.slug.as_str()).collect::<Vec<_>>(),
            vec!["real"]
        );
    }

    #[test]
    fn duplicate_slug_from_spec_and_test_file_is_listed_once() {
        let tmp = project_with_test_dir("./e2e");
        write(tmp.path(), "e2e/a.spec.js", "// spec");
        write(tmp.path(), "e2e/a.test.js", "// spec");

        let found = list_scenarios(tmp.path()).unwrap();

        assert_eq!(found.len(), 1);
        assert_eq!(found[0].slug, "a");
    }

    #[test]
    fn missing_test_dir_points_at_the_config() {
        let tmp = project_with_test_dir("./e2e");

        let err = list_scenarios(tmp.path()).unwrap_err();

        assert_eq!(err.code, "testDirMissing");
        // Шлях у параметрі — саме той, що дав `testDir` конфіга, а не зашита конвенція.
        assert!(
            err.param("path").is_some_and(|p| p.ends_with("e2e")),
            "{err:?}"
        );
    }

    #[test]
    fn feature_path_follows_the_layout_of_the_spec() {
        let tmp = project_with_test_dir("./e2e");
        write(tmp.path(), "e2e/notify-plan/spec.js", "// spec");
        write(tmp.path(), "e2e/notify-plan/uk.feature.md", "# опис");
        write(tmp.path(), "e2e/flat.spec.js", "// spec");
        write(tmp.path(), "e2e/flat.en.feature.md", "# desc");

        let found = list_scenarios(tmp.path()).unwrap();
        let by_slug = |slug: &str| found.iter().find(|s| s.slug == slug).unwrap().clone();

        assert_eq!(
            feature_path(tmp.path(), &by_slug("notify-plan"), "uk").unwrap(),
            tmp.path().join("e2e/notify-plan/uk.feature.md")
        );
        assert_eq!(
            feature_path(tmp.path(), &by_slug("flat"), "en").unwrap(),
            tmp.path().join("e2e/flat.en.feature.md")
        );
    }

    #[test]
    fn feature_path_rejects_unknown_lang_and_missing_file() {
        let tmp = project_with_test_dir("./e2e");
        write(tmp.path(), "e2e/flat.spec.js", "// spec");
        let scenario = list_scenarios(tmp.path()).unwrap().remove(0);

        assert!(feature_path(tmp.path(), &scenario, "de").is_err());
        assert!(feature_path(tmp.path(), &scenario, "uk").is_err());
    }
}
