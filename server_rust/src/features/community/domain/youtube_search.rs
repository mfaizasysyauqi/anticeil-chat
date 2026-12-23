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

            if let Some(video) = item.get("videoRenderer") {
                if let Some(id) = video.get("videoId").and_then(Value::as_str) {
                    if !id.is_empty() {
                        out.push(map_video(video, id));
                    }
                }
            }

            if let Some(lockup) = item.get("lockupViewModel") {
                if let Some(mapped) = map_lockup(lockup) {
                    out.push(mapped);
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

    let parts = dig(meta, &["metadata", "contentMetadataViewModel", "metadataRows"])
        .and_then(Value::as_array)
        .and_then(|rows| rows.first())
        .and_then(|row| row.get("metadataParts"))
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();

    let part_text = |index: usize| {
        parts
            .get(index)
            .and_then(|part| dig(part, &["text", "content"]))
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string()
    };

    let channel = part_text(0);
    let views = part_text(1);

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
        duration: String::new(),
        views,
        uploaded_at: String::new(),
        thumbnail,
    })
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
                                                            "image": { "sources": [{ "url": "https://img/lock.jpg" }] }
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
                                                                            { "text": { "content": "10 rb x ditonton" } }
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
        assert_eq!(items[0].thumbnail, "https://img/lock.jpg");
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
