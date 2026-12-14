//! Evaluasi konten AutoMod komunitas sebagai fungsi murni: aturan aktif dan
//! teks pesan masuk, keputusan blokir keluar. State (DB/ETS) tetap di Elixir.
//!
//! Urutan prioritas sama dengan implementasi Elixir lama: everyone mention,
//! custom blocklist, flagged words, profanitas, known spam, lalu filter invite.

use std::sync::OnceLock;

use regex::Regex;

use super::spam;

const FLAGGED_ABUSE_WORDS: &[&str] = &[
    "scam",
    "phishing",
    "carding",
    "slot gacor",
    "judol",
    "judi online",
    "hack akun",
    "kirim saldo",
    "cheat gratis",
    "token grabber",
];

const SEVERE_PROFANITY_WORDS: &[&str] = &[
    "anjing",
    "bangsat",
    "babi",
    "kontol",
    "memek",
    "ngentot",
    "fuck",
    "bitch",
    "asshole",
    "kys",
];

#[derive(Debug, Default, Clone)]
pub struct AutomodRules {
    pub block_everyone_mentions: bool,
    pub restrict_everyone_mention: bool,
    pub custom_blocklist: Vec<String>,
    pub block_flagged_words: bool,
    pub block_severe_profanity: bool,
    pub block_known_spam: bool,
    pub filter_invites: bool,
    pub block_spam_repeated: bool,
    pub filter_explicit_media: bool,
}

#[derive(Debug, Default)]
pub struct AutomodInput<'a> {
    pub content: &'a str,
    pub attachments: &'a [serde_json::Value],
    pub is_privileged: bool,
    pub hub_invite_code: &'a str,
    pub hub_invite_vanity: &'a str,
    pub rules: AutomodRules,
}

#[derive(Debug, Default, PartialEq, Eq)]
pub struct AutomodVerdict {
    pub blocked_rule: Option<&'static str>,
    pub matched_keyword: Option<String>,
    pub char_flood: bool,
}

pub fn evaluate(input: &AutomodInput<'_>) -> AutomodVerdict {
    let lower = input.content.to_lowercase();

    let blocked = everyone_mention(input, &lower)
        .or_else(|| custom_blocklist(input, &lower))
        .or_else(|| flagged_words(input, &lower))
        .or_else(|| profanity(input, &lower))
        .or_else(|| known_spam(input))
        .or_else(|| invite_filter(input));

    let (blocked_rule, matched_keyword) = match blocked {
        Some((rule, keyword)) => (Some(rule), keyword),
        None => (None, None),
    };

    AutomodVerdict {
        blocked_rule,
        matched_keyword,
        char_flood: spam::has_char_run(input.content, 9),
    }
}

pub fn explicit_media_label() -> &'static Regex {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    PATTERN.get_or_init(|| {
        compile(r"(?i)(nsfw|porn|xxx|hentai|nude|gore|explicit|bokep|sexvideo)")
    })
}

fn everyone_mention(
    input: &AutomodInput<'_>,
    lower: &str,
) -> Option<(&'static str, Option<String>)> {
    let enabled =
        input.rules.block_everyone_mentions || input.rules.restrict_everyone_mention;

    if !enabled || input.is_privileged {
        return None;
    }

    if lower.contains("@everyone") {
        Some(("blockEveryoneMentions", Some("@everyone".to_string())))
    } else if lower.contains("@here") {
        Some(("blockEveryoneMentions", Some("@here".to_string())))
    } else {
        None
    }
}

fn custom_blocklist(
    input: &AutomodInput<'_>,
    lower: &str,
) -> Option<(&'static str, Option<String>)> {
    if lower.is_empty() {
        return None;
    }

    input.rules.custom_blocklist.iter().find_map(|keyword| {
        if keyword.is_empty() {
            return None;
        }
        lower
            .contains(&keyword.to_lowercase())
            .then(|| ("customBlocklist", Some(keyword.clone())))
    })
}

fn flagged_words(
    input: &AutomodInput<'_>,
    lower: &str,
) -> Option<(&'static str, Option<String>)> {
    if !input.rules.block_flagged_words || lower.is_empty() {
        return None;
    }

    FLAGGED_ABUSE_WORDS
        .iter()
        .find(|word| lower.contains(**word))
        .map(|word| ("blockFlaggedWords", Some((*word).to_string())))
}

fn profanity(input: &AutomodInput<'_>, lower: &str) -> Option<(&'static str, Option<String>)> {
    if !input.rules.block_severe_profanity || lower.is_empty() {
        return None;
    }

    profanity_matchers().iter().find_map(|(word, pattern)| {
        let matched = pattern.is_match(lower)
            || (word.chars().count() >= 5 && lower.contains(*word));
        matched.then(|| ("blockSevereProfanity", Some((*word).to_string())))
    })
}

fn known_spam(input: &AutomodInput<'_>) -> Option<(&'static str, Option<String>)> {
    if !input.rules.block_known_spam || input.content.is_empty() {
        return None;
    }

    known_spam_patterns()
        .iter()
        .any(|pattern| pattern.is_match(input.content))
        .then(|| ("blockKnownSpam", Some("phishing-spam-link".to_string())))
}

fn invite_filter(input: &AutomodInput<'_>) -> Option<(&'static str, Option<String>)> {
    if !input.rules.filter_invites || input.is_privileged || input.content.is_empty() {
        return None;
    }

    let matched = invite_pattern().find(input.content)?;
    let matched_lower = matched.as_str().to_lowercase();
    let own_code = input.hub_invite_code.to_lowercase();
    let vanity = input.hub_invite_vanity.to_lowercase();

    let is_self_invite = (!own_code.is_empty() && matched_lower.contains(&own_code))
        || (!vanity.is_empty() && matched_lower.contains(&vanity));

    (!is_self_invite).then(|| ("filterInvites", Some(matched.as_str().to_string())))
}

fn profanity_matchers() -> &'static [(&'static str, Regex)] {
    static MATCHERS: OnceLock<Vec<(&'static str, Regex)>> = OnceLock::new();
    MATCHERS.get_or_init(|| {
        SEVERE_PROFANITY_WORDS
            .iter()
            .map(|word| {
                let pattern = format!(r"(?i)\b{}\b", regex::escape(word));
                (*word, compile(&pattern))
            })
            .collect()
    })
}

fn known_spam_patterns() -> &'static [Regex] {
    static PATTERNS: OnceLock<Vec<Regex>> = OnceLock::new();
    PATTERNS.get_or_init(|| {
        vec![
            compile(r"(?i)free[-.\s]?nitro"),
            compile(r"(?i)discord[-.\s]?(?:nitro|gift|app\.ru)"),
            compile(r"(?i)steamcommun[il]ty"),
            compile(r"(?i)airdrop[-.\s]?claim"),
            compile(r"(?i)wallet[-.\s]?connect[-.\s]?claim"),
            compile(r"(?i)grabify\.link"),
            compile(r"(?i)iplogger\.org"),
            compile(r"(?i)@everyone\s+.*(?:http|free|claim|airdrop)"),
        ]
    })
}

fn invite_pattern() -> &'static Regex {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    PATTERN.get_or_init(|| {
        compile(r"(?i)(discord\.(?:gg|com/invite)|t\.me/joinchat|t\.me/[a-zA-Z0-9_]+|anticeil\.com/invite/[a-zA-Z0-9_-]+)")
    })
}

fn compile(pattern: &str) -> Regex {
    Regex::new(pattern).expect("pola automod valid")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input<'a>(content: &'a str, rules: AutomodRules) -> AutomodInput<'a> {
        AutomodInput {
            content,
            rules,
            ..AutomodInput::default()
        }
    }

    fn everyone_rules() -> AutomodRules {
        AutomodRules {
            block_everyone_mentions: true,
            ..AutomodRules::default()
        }
    }

    #[test]
    fn blocks_everyone_mentions_unless_privileged() {
        let verdict = evaluate(&input("hai @everyone", everyone_rules()));
        assert_eq!(verdict.blocked_rule, Some("blockEveryoneMentions"));
        assert_eq!(verdict.matched_keyword.as_deref(), Some("@everyone"));

        let privileged = evaluate(&AutomodInput {
            content: "hai @everyone",
            is_privileged: true,
            rules: everyone_rules(),
            ..AutomodInput::default()
        });
        assert_eq!(privileged.blocked_rule, None);
    }

    #[test]
    fn blocks_custom_blocklist_and_flagged_words() {
        let rules = AutomodRules {
            custom_blocklist: vec!["Kata Terlarang".to_string()],
            ..AutomodRules::default()
        };
        let verdict = evaluate(&input("ada kata terlarang di sini", rules));
        assert_eq!(verdict.blocked_rule, Some("customBlocklist"));
        assert_eq!(verdict.matched_keyword.as_deref(), Some("Kata Terlarang"));

        let flagged = evaluate(&input(
            "ini phishing",
            AutomodRules {
                block_flagged_words: true,
                ..AutomodRules::default()
            },
        ));
        assert_eq!(flagged.blocked_rule, Some("blockFlaggedWords"));
    }

    #[test]
    fn blocks_profanity_on_word_boundaries() {
        let rules = AutomodRules {
            block_severe_profanity: true,
            ..AutomodRules::default()
        };
        assert_eq!(
            evaluate(&input("dasar anjing kamu", rules.clone())).blocked_rule,
            Some("blockSevereProfanity")
        );
        assert_eq!(evaluate(&input("mengandung", rules)).blocked_rule, None);
    }

    #[test]
    fn blocks_known_spam_links() {
        let rules = AutomodRules {
            block_known_spam: true,
            ..AutomodRules::default()
        };
        let verdict = evaluate(&input("claim free nitro sekarang", rules));
        assert_eq!(verdict.blocked_rule, Some("blockKnownSpam"));
        assert_eq!(verdict.matched_keyword.as_deref(), Some("phishing-spam-link"));
    }

    #[test]
    fn filters_foreign_invites_but_allows_own_code() {
        let rules = AutomodRules {
            filter_invites: true,
            ..AutomodRules::default()
        };
        assert_eq!(
            evaluate(&input("join discord.gg/abcd", rules.clone())).blocked_rule,
            Some("filterInvites")
        );

        let own = AutomodInput {
            content: "join anticeil.com/invite/abcd",
            hub_invite_code: "abcd",
            rules: rules.clone(),
            ..AutomodInput::default()
        };
        assert_eq!(evaluate(&own).blocked_rule, None);

        let privileged = AutomodInput {
            content: "join discord.gg/abcd",
            is_privileged: true,
            rules,
            ..AutomodInput::default()
        };
        assert_eq!(evaluate(&privileged).blocked_rule, None);
    }

    #[test]
    fn reports_char_flood() {
        assert!(evaluate(&input(&"a".repeat(12), AutomodRules::default())).char_flood);
        assert!(!evaluate(&input("pesan biasa", AutomodRules::default())).char_flood);
    }

    #[test]
    fn matches_explicit_media_labels() {
        assert!(explicit_media_label().is_match("video nsfw_1.mp4"));
        assert!(!explicit_media_label().is_match("foto_liburan.png"));
    }
}
