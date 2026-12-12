//! Telemetry ringan: logging ke stderr dan pengukuran durasi operasi.

pub fn init_logging() {
    let level = std::env::var("COMPUTE_LOG_LEVEL").unwrap_or_else(|_| "info".to_string());
    eprintln!("[anticeil-compute] logging initialized (level={level})");
}

pub fn record(name: &str, duration_ms: u128) {
    eprintln!("[telemetry] {name} {duration_ms}ms");
}
