//! Читання `playwright.config.*` — файлу, який робить каталог Playwright-проєктом.
//!
//! Конфіг потрібен нам рівно заради `testDir`: саме він, а не зашита конвенція,
//! каже, де в проєкті лежать тести (`./e2e`, `./tests/e2e`, `./book` — усе трапляється).
//! Повноцінно виконувати JS ми не можемо й не хочемо, тож значення дістається текстовим
//! розбором; коли його не видно (обчислюване, у змінній, у спреді) — падаємо на дефолт
//! самого Playwright, тобто каталог конфіга.

use std::path::{Component, Path, PathBuf};

/// Розширення, з якими Playwright приймає свій конфіг — маркер каталогу проєкту.
const CONFIG_EXTENSIONS: [&str; 6] = ["js", "mjs", "cjs", "ts", "mts", "cts"];

/// Ключ конфіга, значення якого шукаємо.
const TEST_DIR_KEY: &str = "testDir";

/// Шлях до `playwright.config.*` у каталозі, якщо такий файл там є.
pub fn find(project: &Path) -> Option<PathBuf> {
    CONFIG_EXTENSIONS
        .iter()
        .map(|ext| project.join(format!("playwright.config.{ext}")))
        .find(|path| path.is_file())
}

/// Дістає `testDir` з одного рядка конфіга; `None` — рядок не про нього.
fn test_dir_in_line(line: &str) -> Option<String> {
    // Коментар відрізаємо разом із рештою рядка: закоментований `testDir` не має вигравати
    // в реального, який лежить нижче.
    let line = line.split("//").next().unwrap_or(line);
    let after_key = line
        .find(TEST_DIR_KEY)
        .map(|i| &line[i + TEST_DIR_KEY.len()..])?;
    // `testDirectory` — інший ключ, а не наш із хвостом.
    if after_key.starts_with(|c: char| c.is_alphanumeric() || c == '_') {
        return None;
    }
    let value = after_key
        .trim_start()
        .trim_start_matches(['"', '\''])
        .trim_start()
        .strip_prefix(':')?
        .trim_start();

    let mut chars = value.chars();
    let quote = chars.next().filter(|c| matches!(c, '\'' | '"' | '`'))?;
    let raw = chars.as_str().split(quote).next()?.trim();
    (!raw.is_empty()).then(|| raw.to_owned())
}

/// Дістає значення `testDir` із тексту конфіга — перше, що вдалося прочитати.
pub fn parse_test_dir(source: &str) -> Option<String> {
    source.lines().find_map(test_dir_in_line)
}

/// Приводить сире значення `testDir` до каталогу під проєктом.
///
/// Абсолютний шлях чи вихід угору (`../shared`) не приймаємо: тести за межами проєкту
/// зламали б allowlist, на якому тримається доступ до ФС. У такому разі — дефолт Playwright.
pub fn resolve_test_dir(project: &Path, raw: &str) -> PathBuf {
    let candidate = Path::new(raw.trim());
    let mut resolved = project.to_path_buf();
    for component in candidate.components() {
        match component {
            Component::Normal(part) => resolved.push(part),
            // `./e2e` — звична форма запису, крапку просто пропускаємо.
            Component::CurDir => {}
            _ => return project.to_path_buf(),
        }
    }
    resolved
}

/// Каталог із тестами проєкту: `testDir` із конфіга або сам каталог проєкту (дефолт Playwright).
pub fn test_dir(project: &Path) -> PathBuf {
    find(project)
        .and_then(|path| std::fs::read_to_string(path).ok())
        .as_deref()
        .and_then(parse_test_dir)
        .map_or_else(
            || project.to_path_buf(),
            |raw| resolve_test_dir(project, &raw),
        )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn find_detects_every_supported_extension() {
        for ext in CONFIG_EXTENSIONS {
            let tmp = tempfile::tempdir().unwrap();
            let path = tmp.path().join(format!("playwright.config.{ext}"));
            std::fs::write(&path, "export default {}").unwrap();

            assert_eq!(find(tmp.path()), Some(path), "{ext}");
        }
    }

    #[test]
    fn find_returns_none_without_config() {
        let tmp = tempfile::tempdir().unwrap();
        std::fs::write(tmp.path().join("vite.config.js"), "").unwrap();

        assert_eq!(find(tmp.path()), None);
    }

    #[test]
    fn parses_test_dir_in_real_world_forms() {
        for (source, expected) in [
            (
                "export default defineConfig({\n  testDir: './e2e',\n})",
                "./e2e",
            ),
            ("  testDir: \"./tests/e2e/\",", "./tests/e2e/"),
            ("  testDir: `./book`,", "./book"),
            ("  \"testDir\": \"e2e\",", "e2e"),
            ("  testDir : './e2e',", "./e2e"),
        ] {
            assert_eq!(
                parse_test_dir(source).as_deref(),
                Some(expected),
                "{source}"
            );
        }
    }

    #[test]
    fn ignores_commented_out_and_similar_keys() {
        let source = "// testDir: './old',\n  testDirectory: './nope',\n  testDir: './e2e',";

        assert_eq!(parse_test_dir(source).as_deref(), Some("./e2e"));
    }

    #[test]
    fn returns_none_when_value_is_not_a_literal() {
        for source in [
            "export default { testDir }",
            "  testDir: resolve(__dirname, 'e2e'),",
            "  testDir: '',",
            "export default defineConfig({ use: {} })",
        ] {
            assert_eq!(parse_test_dir(source), None, "{source}");
        }
    }

    #[test]
    fn resolve_joins_relative_value_under_project() {
        let project = Path::new("/w/manager/site");

        assert_eq!(
            resolve_test_dir(project, "./e2e"),
            PathBuf::from("/w/manager/site/e2e")
        );
        assert_eq!(
            resolve_test_dir(project, "tests/e2e"),
            PathBuf::from("/w/manager/site/tests/e2e")
        );
    }

    #[test]
    fn resolve_falls_back_to_project_for_escaping_values() {
        let project = Path::new("/w/manager/site");

        for raw in ["/etc", "../shared/e2e", ".", ""] {
            assert_eq!(resolve_test_dir(project, raw), project, "{raw:?}");
        }
    }

    #[test]
    fn test_dir_reads_the_config_of_the_project() {
        let tmp = tempfile::tempdir().unwrap();
        std::fs::write(
            tmp.path().join("playwright.config.js"),
            "export default defineConfig({ testDir: './tests/e2e' })",
        )
        .unwrap();

        assert_eq!(test_dir(tmp.path()), tmp.path().join("tests/e2e"));
    }

    #[test]
    fn test_dir_defaults_to_project_dir_without_readable_value() {
        let tmp = tempfile::tempdir().unwrap();

        assert_eq!(test_dir(tmp.path()), tmp.path());

        std::fs::write(tmp.path().join("playwright.config.js"), "export default {}").unwrap();

        assert_eq!(test_dir(tmp.path()), tmp.path());
    }
}
