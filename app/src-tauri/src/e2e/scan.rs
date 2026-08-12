//! Пошук доступних e2e-сценаріїв у каталозі `site/e2e`.
//! Сценарій — це підкаталог зі `spec.js`; поруч лежать `<lang>.feature.md`-описи,
//! і саме їх наявність визначає, які мови взагалі можна показати в UI.

use std::path::Path;

use serde::Serialize;

use super::repo::{validate_slug, LANGS};
use crate::error::CommandError;

/// Один e2e-сценарій: каталог зі `spec.js` і набором наявних мовних описів.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Scenario {
    /// Ім'я каталогу сценарію, воно ж аргумент решти команд.
    pub slug: String,
    /// Мови, для яких реально існує `<lang>.feature.md` (підмножина [`LANGS`]).
    pub langs: Vec<String>,
}

/// Перелічує сценарії в каталозі `site/e2e`, відсортовані за `slug`.
pub fn list_scenarios(e2e_dir: &Path) -> Result<Vec<Scenario>, CommandError> {
    let entries = std::fs::read_dir(e2e_dir).map_err(|e| {
        CommandError::new("scenarioDirUnreadable")
            .with("path", e2e_dir.display())
            .with("reason", e)
    })?;

    let mut scenarios = Vec::new();
    for entry in entries.flatten() {
        let dir = entry.path();
        if !dir.is_dir() {
            continue;
        }
        let Some(slug) = dir.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        // Той самий фільтр, що й на вході команд: службові каталоги (`fixtures`,
        // `scripts`) відсіює наступна перевірка на `spec.js`, а не цей рядок.
        if validate_slug(slug).is_err() || !dir.join("spec.js").is_file() {
            continue;
        }
        scenarios.push(Scenario {
            slug: slug.to_owned(),
            langs: LANGS
                .iter()
                .filter(|lang| dir.join(format!("{lang}.feature.md")).is_file())
                .map(|lang| (*lang).to_owned())
                .collect(),
        });
    }

    scenarios.sort_by(|a, b| a.slug.cmp(&b.slug));
    Ok(scenarios)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Створює каталог сценарію з `spec.js` (за потреби) і переліченими мовними описами.
    fn make_scenario(root: &Path, slug: &str, with_spec: bool, langs: &[&str]) {
        let dir = root.join(slug);
        std::fs::create_dir_all(&dir).unwrap();
        if with_spec {
            std::fs::write(dir.join("spec.js"), "// spec").unwrap();
        }
        for lang in langs {
            std::fs::write(dir.join(format!("{lang}.feature.md")), "# feature").unwrap();
        }
    }

    #[test]
    fn missing_dir_reports_path_in_error() {
        let tmp = tempfile::tempdir().unwrap();
        let missing = tmp.path().join("e2e");

        let err = list_scenarios(&missing).unwrap_err();

        assert_eq!(err.code, "scenarioDirUnreadable");
        assert_eq!(
            err.param("path"),
            Some(missing.display().to_string().as_str())
        );
        assert!(err.param("reason").is_some());
    }

    #[test]
    fn lists_only_dirs_with_spec_js_sorted_by_slug() {
        let tmp = tempfile::tempdir().unwrap();
        make_scenario(tmp.path(), "survey", true, &["uk"]);
        make_scenario(tmp.path(), "notify-plan", true, &["uk", "en", "tr"]);
        make_scenario(tmp.path(), "fixtures", false, &[]);
        std::fs::write(tmp.path().join("check-drift.mjs"), "// not a dir").unwrap();

        let found = list_scenarios(tmp.path()).unwrap();

        assert_eq!(
            found,
            vec![
                Scenario {
                    slug: "notify-plan".to_owned(),
                    langs: vec!["uk".to_owned(), "en".to_owned(), "tr".to_owned()],
                },
                Scenario {
                    slug: "survey".to_owned(),
                    langs: vec!["uk".to_owned()]
                },
            ]
        );
    }

    #[test]
    fn scenario_without_any_feature_md_is_still_listed() {
        let tmp = tempfile::tempdir().unwrap();
        make_scenario(tmp.path(), "bare", true, &[]);

        let found = list_scenarios(tmp.path()).unwrap();

        assert_eq!(
            found,
            vec![Scenario {
                slug: "bare".to_owned(),
                langs: vec![]
            }]
        );
    }

    #[test]
    fn dirs_with_invalid_slug_are_skipped() {
        let tmp = tempfile::tempdir().unwrap();
        make_scenario(tmp.path(), "Upper Case", true, &["uk"]);
        make_scenario(tmp.path(), "ok", true, &["uk"]);

        let found = list_scenarios(tmp.path()).unwrap();

        assert_eq!(
            found.iter().map(|s| s.slug.as_str()).collect::<Vec<_>>(),
            vec!["ok"]
        );
    }

    #[test]
    fn empty_dir_yields_empty_list() {
        let tmp = tempfile::tempdir().unwrap();
        assert_eq!(list_scenarios(tmp.path()).unwrap(), vec![]);
    }
}
