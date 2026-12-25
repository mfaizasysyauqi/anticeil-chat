//! Ekstraksi item YouTube dari HTML hasil scrape. Fungsi murni: mencari blob
//! `ytInitialData` dengan pencocokan kurung kurawal (bukan regex), mem-parse
//! JSON, lalu mengambil video dari struktur search atau trending.

use serde::Serialize;
use serde_json::Value;

pub const MAX_ITEMS: usize = 16;

#[derive(Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct YoutubeItem {
    pub id: String,
    pub title: String,
    pub channel: String,
    pub duration: String,
    pub views: String,
    pub uploaded_at: String,
    pub thumbnail: String,
}

pub fn extract_items(html: &str) -> Vec<YoutubeItem> {
    let Some(json) = initial_data(html).and_then(|raw| serde_json::from_str::<Value>(raw).ok())
    else {
        return Vec::new();
    };

    let search_items = search_items(&json);
    let items = if search_items.is_empty() {
        trending_items(&json)
    } else {
        search_items
    };

    items.into_iter().take(MAX_ITEMS).collect()
}

pub fn initial_data(html: &str) -> Option<&str> {
    let marker = html.find("ytInitialData")?;
    let after_marker = &html[marker..];
    let equals = after_marker.find('=')?;
    let after_equals = &after_marker[equals + 1..];
    let start = marker + equals + 1 + after_equals.find('{')?;

    let bytes = html.as_bytes();
    let mut depth = 0usize;
    let mut in_string = false;
    let mut escaped = false;

    for index in start..bytes.len() {
        let byte = bytes[index];

        if in_string {
            if escaped {
                escaped = false;
            } else if byte == b'\\' {
                escaped = true;
            } else if byte == b'"' {
                in_string = false;
            }
            continue;
        }

        match byte {
            b'"' => in_string = true,
            b'{' => depth += 1,
            b'}' => {
                depth = depth.saturating_sub(1);
                if depth == 0 {
                    return std::str::from_utf8(&bytes[start..=index]).ok();
                }
            }
            _ => {}
        }
    }

    None
}

fn search_items(json: &Value) -> Vec<YoutubeItem> {
    let Some(sections) = dig(
        json,
        &[
            "contents",
            "twoColumnSearchResultsRenderer",
            "primaryContents",
            "sectionListRenderer",
            "contents",
        ],
    )
    .and_then(Value::as_array)
    else {
        return Vec::new();
    };

    sections
        .iter()
        .flat_map(|section| {
            dig(section, &["itemSectionRenderer", "contents"])
                .and_then(Value::as_array)
                .map(|items| video_items(items))
                .unwrap_or_default()
        })
        .collect()
}

fn trending_items(json: &Value) -> Vec<YoutubeItem> {
    let Some(tabs) = dig(
        json,
        &[
            "contents",
            "twoColumnBrowseResultsRenderer",
            "tabs",
        ],
    )
    .and_then(Value::as_array)
    else {
        return Vec::new();
    };

    tabs.iter()
        .flat_map(|tab| {
            dig(
                tab,
                &[
                    "tabRenderer",
                    "content",
                    "sectionListRenderer",
                    "contents",
                ],
            )
            .and_then(Value::as_array)
            .map(|sections| {
                sections
                    .iter()
                    .flat_map(|section| {
                        dig(
                            section,
                            &[
                                "itemSectionRenderer",
                                "contents",
                            ],
                        )
                        .and_then(|contents| contents.as_array())
                        .and_then(|contents| contents.first())
                        .and_then(|first| {
                            dig(
                                first,
                                &[
                                    "shelfRenderer",
                                    "content",
                                    "expandedShelfContentsRenderer",
                                    "items",
                                ],
                            )
                        })
                        .and_then(Value::as_array)
                        .map(|items| video_items(items))
                        .unwrap_or_default()
                    })
                    .collect::<Vec<_>>()
            })
            .unwrap_or_default()
        })
        .collect()
}

fn video_items(items: &[Value]) -> Vec<YoutubeItem> {
    items
        .iter()
        .flat_map(|item| {
            let mut out = Vec::new();
            let content = item
                .get("richItemRenderer")
                .and_then(|rich| rich.get("content"))
                .unwrap_or(item);

            if let Some(video) = content.get("videoRenderer") {
                if let Some(id) = video.get("videoId").and_then(Value::as_str) {
                    if !id.is_empty() {
                        out.push(map_video(video, id));
                    }
                }
            }

            if let Some(lockup) = content.get("lockupViewModel") {
                if let Some(mapped) = map_lockup(lockup) {
                    out.push(mapped);
                }
            }

            // Legacy/alternate shape: compact/search video renderers nested differently.
            if out.is_empty() {
                if let Some(video) = item.get("videoWithContextRenderer") {
                    if let Some(id) = video.get("videoId").and_then(Value::as_str) {
                        if !id.is_empty() {
                            out.push(map_video(video, id));
                        }
                    }
                }
            }

            out
        })
        .collect()
}

fn map_lockup(lockup: &Value) -> Option<YoutubeItem> {
    let content_type = lockup.get("contentType").and_then(Value::as_str).unwrap_or("");
    if content_type != "LOCKUP_CONTENT_TYPE_VIDEO" {
        return None;
    }

    let id = lockup.get("contentId").and_then(Value::as_str)?;
    if id.is_empty() {
        return None;
    }

    let meta = dig(lockup, &["metadata", "lockupMetadataViewModel"])?;

    let title = dig(meta, &["title", "content"])
        .and_then(Value::as_str)
        .unwrap_or("YouTube Video")
        .to_string();

    let rows = dig(meta, &["metadata", "contentMetadataViewModel", "metadataRows"])
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();

    let mut parts: Vec<String> = Vec::new();
    for row in &rows {
        if let Some(row_parts) = row.get("metadataParts").and_then(Value::as_array) {
            for part in row_parts {
                if let Some(text) = dig(part, &["text", "content"]).and_then(Value::as_str) {
                    let trimmed = text.trim();
                    if !trimmed.is_empty() {
                        parts.push(trimmed.to_string());
                    }
                }
            }
        }
    }

    let channel = parts.first().cloned().unwrap_or_default();
    let (views, uploaded_at) = classify_lockup_meta(&parts);

    let duration = lockup_duration(lockup).unwrap_or_default();

    let thumbnail = dig(lockup, &["contentImage", "thumbnailViewModel", "image", "sources"])
        .and_then(Value::as_array)
        .and_then(|sources| sources.last())
        .and_then(|source| source.get("url"))
        .and_then(Value::as_str)
        .map(str::to_string)
        .unwrap_or_else(|| format!("https://i.ytimg.com/vi/{id}/hqdefault.jpg"));

    Some(YoutubeItem {
        id: id.to_string(),
        title,
        channel: if channel.is_empty() {
            "YouTube".to_string()
        } else {
            channel
        },
        duration,
        views,
        uploaded_at,
        thumbnail,
    })
}

fn classify_lockup_meta(parts: &[String]) -> (String, String) {
    let mut views = String::new();
    let mut uploaded_at = String::new();

    for part in parts.iter().skip(1) {
        let lower = part.to_ascii_lowercase();
        let is_view = lower.contains("view")
            || lower.contains("ditonton")
            || lower.contains("x tontonan")
            || lower.contains("watching");
        let is_time = lower.contains("ago")
            || lower.contains("lalu")
            || lower.contains("streamed")
            || lower.contains("diputar")
            || lower.contains("premier")
            || lower.contains("live")
            || lower.contains("baru");

        if is_view && views.is_empty() {
            views = part.clone();
        } else if is_time && uploaded_at.is_empty() {
            uploaded_at = part.clone();
        } else if views.is_empty() {
            views = part.clone();
        } else if uploaded_at.is_empty() {
            uploaded_at = part.clone();
        }
    }

    (views, uploaded_at)
}

fn lockup_duration(lockup: &Value) -> Option<String> {
    let overlays = dig(lockup, &["contentImage", "thumbnailViewModel", "overlays"])
        .and_then(Value::as_array)?;

    for overlay in overlays {
        let candidates = [
            dig(
                overlay,
                &[
                    "thumbnailOverlayBadgeViewModel",
                    "thumbnailBadges",
                    "0",
                    "thumbnailBadgeViewModel",
                    "text",
                ],
            ),
            dig(
                overlay,
                &[
                    "thumbnailBottomOverlayViewModel",
                    "badges",
                    "0",
                    "thumbnailBadgeViewModel",
                    "text",
                ],
            ),
        ];

        for candidate in candidates {
            if let Some(text) = candidate.and_then(Value::as_str) {
                let trimmed = text.trim();
                if looks_like_duration(trimmed) {
                    return Some(trimmed.to_string());
                }
            }
        }

        // Some shapes expose badge arrays with more than one item.
        if let Some(badges) = dig(overlay, &["thumbnailOverlayBadgeViewModel", "thumbnailBadges"])
            .and_then(Value::as_array)
        {
            for badge in badges {
                if let Some(text) = dig(badge, &["thumbnailBadgeViewModel", "text"]).and_then(Value::as_str) {
                    let trimmed = text.trim();
                    if looks_like_duration(trimmed) {
                        return Some(trimmed.to_string());
                    }
                }
            }
        }
    }

    None
}

fn looks_like_duration(value: &str) -> bool {
    let parts: Vec<&str> = value.split(':').collect();
    if parts.len() < 2 || parts.len() > 3 {
        return false;
    }
    if !parts
        .iter()
        .all(|p| !p.is_empty() && p.len() <= 2 && p.chars().all(|c| c.is_ascii_digit()))
    {
        return false;
    }
    // minutes/seconds segments should be 2 digits when present after the first segment.
    parts.iter().skip(1).all(|p| p.len() == 2)
}

fn map_video(video: &Value, id: &str) -> YoutubeItem {
    let thumbnail = dig(video, &["thumbnail", "thumbnails"])
        .and_then(Value::as_array)
        .and_then(|thumbnails| thumbnails.last())
        .and_then(|last| last.get("url"))
        .and_then(Value::as_str)
        .map(str::to_string)
        .unwrap_or_else(|| format!("https://i.ytimg.com/vi/{id}/hqdefault.jpg"));

    YoutubeItem {
        id: id.to_string(),
        title: text_at(video, &["title", "runs", "0", "text"])
            .unwrap_or_else(|| "YouTube Video".to_string()),
        channel: text_at(video, &["ownerText", "runs", "0", "text"])
            .unwrap_or_else(|| "YouTube".to_string()),
        duration: text_at(video, &["lengthText", "simpleText"]).unwrap_or_default(),
        views: text_at(video, &["viewCountText", "simpleText"]).unwrap_or_default(),
        uploaded_at: text_at(video, &["publishedTimeText", "simpleText"]).unwrap_or_default(),
        thumbnail,
    }
}

fn text_at(video: &Value, path: &[&str]) -> Option<String> {
    let mut current = video;

    for key in path {
        current = match key.parse::<usize>() {
            Ok(index) => current.get(index),
            Err(_) => current.get(*key),
        }?;
    }

    current.as_str().map(str::to_string)
}

fn dig<'a>(value: &'a Value, path: &[&str]) -> Option<&'a Value> {
    path.iter().try_fold(value, |current, key| current.get(*key))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn html_with(data: Value) -> String {
        format!(
            "<html><script>var ytInitialData = {};</script></html>",
            serde_json::to_string(&data).expect("json")
        )
    }

    fn search_data() -> Value {
        serde_json::json!({
            "contents": {
                "twoColumnSearchResultsRenderer": {
                    "primaryContents": {
                        "sectionListRenderer": {
                            "contents": [
                                {
                                    "itemSectionRenderer": {
                                        "contents": [
                                            {
                                                "videoRenderer": {
                                                    "videoId": "abc123",
                                                    "title": { "runs": [{ "text": "Lagu Contoh" }] },
                                                    "ownerText": { "runs": [{ "text": "Channel Contoh" }] },
                                                    "lengthText": { "simpleText": "3:21" },
                                                    "viewCountText": { "simpleText": "1.2M views" },
                                                    "publishedTimeText": { "simpleText": "2 tahun lalu" },
                                                    "thumbnail": { "thumbnails": [{ "url": "https://img/1.jpg" }, { "url": "https://img/2.jpg" }] }
                                                }
                                            },
                                            { "videoRenderer": { "title": {} } }
                                        ]
                                    }
                                }
                            ]
                        }
                    }
                }
            }
        })
    }

    #[test]
    fn extracts_search_items() {
        let items = extract_items(&html_with(search_data()));
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].id, "abc123");
        assert_eq!(items[0].title, "Lagu Contoh");
        assert_eq!(items[0].channel, "Channel Contoh");
        assert_eq!(items[0].duration, "3:21");
        assert_eq!(items[0].thumbnail, "https://img/2.jpg");
    }

    #[test]
    fn falls_back_to_trending_items() {
        let trending = serde_json::json!({
            "contents": {
                "twoColumnBrowseResultsRenderer": {
                    "tabs": [
                        {
                            "tabRenderer": {
                                "content": {
                                    "sectionListRenderer": {
                                        "contents": [
                                            {
                                                "itemSectionRenderer": {
                                                    "contents": [
                                                        {
                                                            "shelfRenderer": {
                                                                "content": {
                                                                    "expandedShelfContentsRenderer": {
                                                                        "items": [
                                                                            {
                                                                                "videoRenderer": {
                                                                                    "videoId": "trend1",
                                                                                    "title": { "runs": [{ "text": "Trending" }] }
                                                                                }
                                                                            }
                                                                        ]
                                                                    }
                                                                }
                                                            }
                                                        }
                                                    ]
                                                }
                                            }
                                        ]
                                    }
                                }
                            }
                        }
                    ]
                }
            }
        });

        let items = extract_items(&html_with(trending));
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].id, "trend1");
        assert_eq!(items[0].channel, "YouTube");
        assert_eq!(items[0].thumbnail, "https://i.ytimg.com/vi/trend1/hqdefault.jpg");
    }

    #[test]
    fn extracts_lockup_video_items_and_skips_playlists() {
        let data = serde_json::json!({
            "contents": {
                "twoColumnSearchResultsRenderer": {
                    "primaryContents": {
                        "sectionListRenderer": {
                            "contents": [
                                {
                                    "itemSectionRenderer": {
                                        "contents": [
                                            {
                                                "lockupViewModel": {
                                                    "contentId": "lock1",
                                                    "contentType": "LOCKUP_CONTENT_TYPE_VIDEO",
                                                    "contentImage": {
                                                        "thumbnailViewModel": {
                                                            "image": { "sources": [{ "url": "https://img/lock.jpg" }] },
                                                            "overlays": [
                                                                {
                                                                    "thumbnailOverlayBadgeViewModel": {
                                                                        "thumbnailBadges": [
                                                                            {
                                                                                "thumbnailBadgeViewModel": {
                                                                                    "text": "12:34"
                                                                                }
                                                                            }
                                                                        ]
                                                                    }
                                                                }
                                                            ]
                                                        }
                                                    },
                                                    "metadata": {
                                                        "lockupMetadataViewModel": {
                                                            "title": { "content": "Judul Lockup" },
                                                            "metadata": {
                                                                "contentMetadataViewModel": {
                                                                    "metadataRows": [
                                                                        { "metadataParts": [
                                                                            { "text": { "content": "Channel Lockup" } },
                                                                            { "text": { "content": "10 rb x ditonton" } },
                                                                            { "text": { "content": "2 hari lalu" } }
                                                                        ] }
                                                                    ]
                                                                }
                                                            }
                                                        }
                                                    }
                                                }
                                            },
                                            {
                                                "lockupViewModel": {
                                                    "contentId": "PL123",
                                                    "contentType": "LOCKUP_CONTENT_TYPE_PLAYLIST",
                                                    "metadata": {
                                                        "lockupMetadataViewModel": {
                                                            "title": { "content": "Playlist" }
                                                        }
                                                    }
                                                }
                                            }
                                        ]
                                    }
                                }
                            ]
                        }
                    }
                }
            }
        });

        let items = extract_items(&html_with(data));
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].id, "lock1");
        assert_eq!(items[0].title, "Judul Lockup");
        assert_eq!(items[0].channel, "Channel Lockup");
        assert_eq!(items[0].views, "10 rb x ditonton");
        assert_eq!(items[0].uploaded_at, "2 hari lalu");
        assert_eq!(items[0].duration, "12:34");
        assert_eq!(items[0].thumbnail, "https://img/lock.jpg");
    }

    #[test]
    fn extracts_rich_item_wrapped_video_renderers() {
        let data = serde_json::json!({
            "contents": {
                "twoColumnSearchResultsRenderer": {
                    "primaryContents": {
                        "sectionListRenderer": {
                            "contents": [
                                {
                                    "itemSectionRenderer": {
                                        "contents": [
                                            {
                                                "richItemRenderer": {
                                                    "content": {
                                                        "videoRenderer": {
                                                            "videoId": "rich1",
                                                            "title": { "runs": [{ "text": "Rich Result" }] },
                                                            "ownerText": { "runs": [{ "text": "Rich Channel" }] },
                                                            "lengthText": { "simpleText": "4:05" },
                                                            "viewCountText": { "simpleText": "99 views" },
                                                            "publishedTimeText": { "simpleText": "1 day ago" }
                                                        }
                                                    }
                                                }
                                            }
                                        ]
                                    }
                                }
                            ]
                        }
                    }
                }
            }
        });

        let items = extract_items(&html_with(data));
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].id, "rich1");
        assert_eq!(items[0].title, "Rich Result");
        assert_eq!(items[0].channel, "Rich Channel");
        assert_eq!(items[0].duration, "4:05");
    }

    #[test]
    fn limits_items_to_sixteen() {
        let videos: Vec<Value> = (0..20)
            .map(|index| {
                serde_json::json!({
                    "videoRenderer": {
                        "videoId": format!("vid{index}"),
                        "title": { "runs": [{ "text": "Video" }] }
                    }
                })
            })
            .collect();

        let data = serde_json::json!({
            "contents": {
                "twoColumnSearchResultsRenderer": {
                    "primaryContents": {
                        "sectionListRenderer": {
                            "contents": [
                                { "itemSectionRenderer": { "contents": videos } }
                            ]
                        }
                    }
                }
            }
        });

        assert_eq!(extract_items(&html_with(data)).len(), MAX_ITEMS);
    }

    #[test]
    fn matches_braces_inside_strings() {
        let html = r#"<script>ytInitialData = {"a": "} bukan akhir", "b": {"c": 1}};</script>"#;
        assert_eq!(initial_data(html), Some(r#"{"a": "} bukan akhir", "b": {"c": 1}}"#));
    }

    #[test]
    fn returns_empty_without_initial_data() {
        assert!(extract_items("<html>tanpa data</html>").is_empty());
        assert!(extract_items("").is_empty());
        assert_eq!(initial_data("ytInitialData = tanpa kurung"), None);
    }
}
