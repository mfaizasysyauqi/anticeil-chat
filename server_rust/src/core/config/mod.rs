//! Konfigurasi runtime worker compute.

#[derive(Debug, Clone)]
pub struct Config {
    pub redis_url: String,
    pub event_capacity: usize,
}

impl Config {
    pub fn from_env() -> Self {
        Self {
            redis_url: std::env::var("REDIS_URL").unwrap_or_else(|_| "redis://127.0.0.1:6379".to_string()),
            event_capacity: std::env::var("COMPUTE_EVENT_CAPACITY")
                .ok()
                .and_then(|value| value.parse().ok())
                .unwrap_or(256),
        }
    }
}

impl Default for Config {
    fn default() -> Self {
        Self {
            redis_url: "redis://127.0.0.1:6379".to_string(),
            event_capacity: 256,
        }
    }
}
