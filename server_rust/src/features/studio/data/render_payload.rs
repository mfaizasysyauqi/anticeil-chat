use serde::Deserialize;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtractAudioPayload {
    pub input_path: String,
    pub output_path: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CutClipPayload {
    pub input_path: String,
    pub output_path: String,
    pub start: f64,
    pub duration: f64,
    #[serde(default)]
    pub aspect: Option<String>,
    #[serde(default)]
    pub camera_motion: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BurnSubtitlesPayload {
    pub input_path: String,
    pub subtitle_path: String,
    pub output_path: String,
    #[serde(default)]
    pub force_style: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProbePayload {
    pub path: String,
}
