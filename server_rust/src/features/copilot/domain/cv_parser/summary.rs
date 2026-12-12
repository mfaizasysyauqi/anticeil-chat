//! Ringkasan CV heuristik (tanpa LLM): headline, skill, role, project, metrik.
//! Port dari `build_heuristic_cv_summary/2` sisi Elixir.

use std::sync::OnceLock;

use regex::Regex;
use serde_json::{json, Value};

use crate::shared::time::now_iso;

use super::text::truncate_chars;

const SKILL_TOKENS: [&str; 19] = [
    "TypeScript",
    "JavaScript",
    "React",
    "Next.js",
    "Node.js",
    "PostgreSQL",
    "Python",
    "Go",
    "Rust",
    "Docker",
    "Kubernetes",
    "AWS",
    "GCP",
    "Tailwind",
    "Fastify",
    "GraphQL",
    "Redis",
    "WebRTC",
    "AI",
];

pub fn build_heuristic_cv_summary(text: &str, file_name: Option<&str>) -> Value {
    let lines: Vec<&str> = text
        .lines()
        .map(str::trim)
        .filter(|line| line.chars().count() > 2)
        .collect();

    let headline = lines
        .first()
        .map(|line| truncate_chars(line, 120))
        .unwrap_or_else(|| "Candidate Profile".to_string());

    let metrics: Vec<String> = metric_pattern()
        .find_iter(text)
        .map(|matched| matched.as_str().to_string())
        .collect::<Vec<_>>()
        .into_iter()
        .fold(Vec::new(), |mut unique, item| {
            if !unique.contains(&item) {
                unique.push(item);
            }
            unique
        })
        .into_iter()
        .take(6)
        .collect();

    let lower_text = text.to_lowercase();
    let skills: Vec<String> = SKILL_TOKENS
        .iter()
        .filter(|skill| lower_text.contains(&skill.to_lowercase()))
        .map(|skill| skill.to_string())
        .collect();
    let skills = if skills.is_empty() {
        vec!["Problem Solving".to_string(), "Product Delivery".to_string()]
    } else {
        skills
    };

    let projects: Vec<String> = lines
        .iter()
        .filter(|line| project_pattern().is_match(line))
        .take(4)
        .map(|line| truncate_chars(line, 120))
        .collect();

    let roles: Vec<String> = lines
        .iter()
        .skip(1)
        .take(3)
        .map(|line| truncate_chars(line, 100))
        .collect();

    let summary_text = truncate_chars(&lines.iter().take(12).cloned().collect::<Vec<_>>().join(" | "), 880);

    json!({
        "headline": headline,
        "skills": skills,
        "roles": roles,
        "projects": projects,
        "metrics": metrics,
        "summaryText": summary_text,
        "rawExcerpt": truncate_chars(text, 1500),
        "fileName": file_name,
        "updatedAt": now_iso(),
    })
}

fn metric_pattern() -> &'static Regex {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    PATTERN.get_or_init(|| {
        Regex::new(r"(?i)\b\d+(?:\.\d+)?\s*(?:%|x|k|M|ms|s|users|req/s|Rp|\$|years?|tahun)\b")
            .expect("valid metric pattern")
    })
}

fn project_pattern() -> &'static Regex {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    PATTERN.get_or_init(|| {
        Regex::new(r"(?i)built|led|ship|develop|membangun|project|aplikasi")
            .expect("valid project pattern")
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_summary_from_cv_text() {
        let text = "Budi Santoso\nSenior Backend Engineer\nBuilt payment service with 3x latency drop\nSkills: React, PostgreSQL, Docker";
        let summary = build_heuristic_cv_summary(text, Some("cv.pdf"));

        assert_eq!(summary["headline"], "Budi Santoso");
        assert_eq!(summary["fileName"], "cv.pdf");
        assert!(summary["skills"]
            .as_array()
            .expect("skills")
            .contains(&json!("React")));
        assert!(summary["metrics"]
            .as_array()
            .expect("metrics")
            .contains(&json!("3x")));
    }

    #[test]
    fn falls_back_when_text_is_empty() {
        let summary = build_heuristic_cv_summary("", None);
        assert_eq!(summary["headline"], "Candidate Profile");
        assert_eq!(summary["skills"], json!(["Problem Solving", "Product Delivery"]));
    }
}
