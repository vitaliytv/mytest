//! Машиночитна помилка Tauri-команди: стабільний код + іменовані параметри замість готового тексту.
//!
//! Мова інтерфейсу живе тільки у фронтенді (`src/i18n/*`), тому backend навмисно не форматує
//! речення для людини — інакше повідомлення про помилку лишалось би однією мовою незалежно від
//! обраної в UI. Код тут — це ключ повідомлення в каталогах перекладу (`errors.<code>`), а
//! `params` — його підстановки.

use std::collections::BTreeMap;

use serde::Serialize;

/// Помилка команди у формі, яку UI перекладає сам.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct CommandError {
    /// Стабільний код помилки, він же ключ `errors.<code>` у каталогах перекладу.
    pub code: String,
    /// Іменовані підстановки повідомлення (шлях, мова, причина тощо).
    pub params: BTreeMap<String, String>,
}

impl CommandError {
    /// Створює помилку з кодом і без параметрів.
    pub fn new(code: &str) -> Self {
        Self {
            code: code.to_owned(),
            params: BTreeMap::new(),
        }
    }

    /// Додає іменований параметр повідомлення; повертає себе для ланцюжка викликів.
    #[must_use]
    pub fn with(mut self, key: &str, value: impl ToString) -> Self {
        self.params.insert(key.to_owned(), value.to_string());
        self
    }

    /// Значення параметра; `None`, якщо параметра немає. Лише для тверджень у тестах —
    /// у продакшн-збірці параметри читає фронтенд із серіалізованого JSON, не Rust.
    #[cfg(test)]
    pub fn param(&self, key: &str) -> Option<&str> {
        self.params.get(key).map(String::as_str)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn new_error_has_code_and_no_params() {
        let error = CommandError::new("bunxNotFound");

        assert_eq!(error.code, "bunxNotFound");
        assert!(error.params.is_empty());
        assert_eq!(error.param("reason"), None);
    }

    #[test]
    fn with_collects_named_params() {
        let error = CommandError::new("unsupportedLang")
            .with("lang", "de")
            .with("supported", "uk, en, tr");

        assert_eq!(error.param("lang"), Some("de"));
        assert_eq!(error.param("supported"), Some("uk, en, tr"));
    }

    #[test]
    fn with_overwrites_the_same_key() {
        let error = CommandError::new("invalidSlug")
            .with("slug", "first")
            .with("slug", "second");

        assert_eq!(error.param("slug"), Some("second"));
        assert_eq!(error.params.len(), 1);
    }

    #[test]
    fn serializes_to_code_and_params_for_the_ui() {
        let error = CommandError::new("siteDirMissing").with("path", "/srv/manager/site");

        let json = serde_json::to_value(&error).unwrap();

        assert_eq!(json["code"], "siteDirMissing");
        assert_eq!(json["params"]["path"], "/srv/manager/site");
    }
}
