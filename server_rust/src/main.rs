//! Anticeil compute worker: proses CPU/memory-intensive (media/audio pipeline,
//! WebRTC worker, kalkulasi berat) dengan event bus internal.
//!
//! Arsitektur:
//! - `core/`: config, error, telemetry, event bus (+ bridge ke Elixir)
//! - `shared/`: utilitas dan tipe bersama
//! - `features/`: modul domain/data/presentation per fitur compute
//!
//! Mode headless: membaca envelope `compute.request` (JSON per baris) dari
//! stdin dan menulis `compute.result` ke stdout, sehingga Elixir dapat
//! memanggilnya lewat port/stdio tanpa Redis.

pub mod core;
pub mod features;
pub mod shared;

use std::io::{BufRead, Write};

use crate::core::events::event_bus::EventEnvelope;

fn main() {
    let stdin = std::io::stdin();
    let mut stdout = std::io::stdout();

    for line in stdin.lock().lines() {
        let Ok(line) = line else { break };
        if line.trim().is_empty() {
            continue;
        }

        let response = match serde_json::from_str::<EventEnvelope>(&line) {
            Ok(request) => handle_request(request),
            Err(error) => EventEnvelope::result(
                "unknown",
                false,
                None,
                Some(format!("invalid envelope: {error}")),
            ),
        };

        let encoded = serde_json::to_string(&response).unwrap_or_else(|_| "{}".to_string());
        if writeln!(stdout, "{encoded}").is_err() {
            break;
        }
        let _ = stdout.flush();
    }
}

fn handle_request(request: EventEnvelope) -> EventEnvelope {
    let id = request.id.clone();
    let op = request.op.clone().unwrap_or_default();
    let payload = request.payload.unwrap_or(serde_json::Value::Null);

    match features::dispatch(&op, payload) {
        Ok(data) => EventEnvelope::result(id, true, Some(data), None),
        Err(error) => EventEnvelope::result(id, false, None, Some(error.to_string())),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn handles_cv_extract_request() {
        let request = EventEnvelope::request(
            "req_1",
            "cv.extract",
            serde_json::json!({ "rawText": "Halo CV" }),
        );
        let response = handle_request(request);
        assert_eq!(response.kind, "compute.result");
        assert_eq!(response.ok, Some(true));
        assert_eq!(response.data.expect("data")["text"], "Halo CV");
    }

    #[test]
    fn reports_unknown_ops_as_errors() {
        let request = EventEnvelope::request("req_2", "nope", serde_json::json!({}));
        let response = handle_request(request);
        assert_eq!(response.ok, Some(false));
        assert!(response.error.expect("error").contains("unknown op"));
    }
}
