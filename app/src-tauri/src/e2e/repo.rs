//! Резолв кореня зовнішнього репозиторію `manager` та побудова шляхів до e2e-сценаріїв.
//! Шлях приходить лише з конфігурації (env), ніколи не задається жорстко в коді, а `slug`/`lang`
//! валідуються ДО будь-якого звернення до файлової системи — це і є межа, що не пускає
//! `../` та абсолютні шляхи з UI у `fs::read_to_string`.

use std::path::{Path, PathBuf};

use crate::error::CommandError;

/// Змінна оточення з абсолютним шляхом до кореня репозиторію `manager`.
pub const REPO_ENV: &str = "MYTEST_MANAGER_REPO";

/// Мови, якими існують `<lang>.feature.md`-описи сценаріїв.
pub const LANGS: [&str; 3] = ["uk", "en", "tr"];

/// Максимальна довжина `slug` — сценарії іменуються коротко, довше значення завжди помилка.
const MAX_SLUG_LEN: usize = 100;

/// Перетворює сире значення конфігурації на корінь репозиторію: порожнє чи відносне — помилка.
pub fn repo_root_from(raw: Option<&str>) -> Result<PathBuf, CommandError> {
    let value = raw
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .ok_or_else(|| CommandError::new("repoNotConfigured").with("env", REPO_ENV))?;

    let path = PathBuf::from(value);
    if !path.is_absolute() {
        return Err(CommandError::new("repoNotAbsolute")
            .with("env", REPO_ENV)
            .with("value", value));
    }
    Ok(path)
}

/// Читає корінь репозиторію `manager` зі змінної оточення [`REPO_ENV`].
pub fn repo_root() -> Result<PathBuf, CommandError> {
    repo_root_from(std::env::var(REPO_ENV).ok().as_deref())
}

/// Каталог `site` всередині репозиторію — cwd для запуску Playwright.
pub fn site_dir(root: &Path) -> PathBuf {
    root.join("site")
}

/// Каталог `site/e2e` — де лежать каталоги сценаріїв.
pub fn e2e_dir(root: &Path) -> PathBuf {
    site_dir(root).join("e2e")
}

/// Пропускає лише `slug` вигляду `notify-plan`: без роздільників шляху, `..` і верхнього регістру.
pub fn validate_slug(slug: &str) -> Result<(), CommandError> {
    let ok = !slug.is_empty()
        && slug.len() <= MAX_SLUG_LEN
        && slug
            .chars()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-' || c == '_');

    if ok {
        Ok(())
    } else {
        Err(CommandError::new("invalidSlug").with("slug", slug))
    }
}

/// Пропускає лише мови зі списку [`LANGS`].
pub fn validate_lang(lang: &str) -> Result<(), CommandError> {
    if LANGS.contains(&lang) {
        Ok(())
    } else {
        Err(CommandError::new("unsupportedLang")
            .with("lang", lang)
            .with("supported", LANGS.join(", ")))
    }
}

/// Шлях до `site/e2e/<slug>/<lang>.feature.md` після валідації обох сегментів.
pub fn feature_path(root: &Path, slug: &str, lang: &str) -> Result<PathBuf, CommandError> {
    validate_slug(slug)?;
    validate_lang(lang)?;
    Ok(e2e_dir(root).join(slug).join(format!("{lang}.feature.md")))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn repo_root_from_rejects_missing_and_blank() {
        for raw in [None, Some(""), Some("   ")] {
            let err = repo_root_from(raw).unwrap_err();
            assert_eq!(err.code, "repoNotConfigured");
            assert_eq!(err.param("env"), Some(REPO_ENV));
        }
    }

    #[test]
    fn repo_root_from_rejects_relative_path() {
        let err = repo_root_from(Some("../manager")).unwrap_err();

        assert_eq!(err.code, "repoNotAbsolute");
        assert_eq!(err.param("value"), Some("../manager"));
    }

    #[test]
    fn repo_root_from_trims_and_accepts_absolute() {
        assert_eq!(
            repo_root_from(Some("  /srv/manager  ")).unwrap(),
            PathBuf::from("/srv/manager")
        );
    }

    #[test]
    fn dirs_are_nested_under_site() {
        let root = PathBuf::from("/srv/manager");
        assert_eq!(site_dir(&root), PathBuf::from("/srv/manager/site"));
        assert_eq!(e2e_dir(&root), PathBuf::from("/srv/manager/site/e2e"));
    }

    #[test]
    fn validate_slug_accepts_real_scenario_names() {
        for slug in ["notify-plan", "route_leave_filters", "survey", "e2e10"] {
            assert!(validate_slug(slug).is_ok(), "{slug}");
        }
    }

    #[test]
    fn validate_slug_rejects_traversal_and_separators() {
        for slug in [
            "",
            "..",
            "../fixtures",
            "a/b",
            "a\\b",
            "Notify",
            "a b",
            "a.b",
        ] {
            let err = validate_slug(slug).unwrap_err();
            assert_eq!(err.code, "invalidSlug", "{slug:?} мав бути відхилений");
            assert_eq!(err.param("slug"), Some(slug));
        }
    }

    #[test]
    fn validate_slug_rejects_overlong_value() {
        assert!(validate_slug(&"a".repeat(MAX_SLUG_LEN + 1)).is_err());
    }

    #[test]
    fn validate_lang_accepts_only_known_langs() {
        for lang in LANGS {
            assert!(validate_lang(lang).is_ok(), "{lang}");
        }

        let err = validate_lang("ru").unwrap_err();
        assert_eq!(err.code, "unsupportedLang");
        assert_eq!(err.param("lang"), Some("ru"));
        assert_eq!(err.param("supported"), Some("uk, en, tr"));

        assert!(validate_lang("../uk").is_err());
    }

    #[test]
    fn feature_path_builds_expected_layout() {
        let path = feature_path(Path::new("/srv/manager"), "notify-plan", "tr").unwrap();
        assert_eq!(
            path,
            PathBuf::from("/srv/manager/site/e2e/notify-plan/tr.feature.md")
        );
    }

    #[test]
    fn feature_path_propagates_validation_errors() {
        assert!(feature_path(Path::new("/srv/manager"), "../etc", "uk").is_err());
        assert!(feature_path(Path::new("/srv/manager"), "notify-plan", "de").is_err());
    }
}
