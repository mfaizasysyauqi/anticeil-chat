//! Anticeil compute worker: proses CPU/memory-intensive (media/audio pipeline,
//! WebRTC worker, kalkulasi berat) dengan event bus internal.
//!
//! Arsitektur:
//! - `core/`: config, error, telemetry, event bus (+ bridge ke Elixir)
//! - `shared/`: utilitas dan tipe bersama
//! - `features/`: modul feature-first `domain/` -> `data/` -> `presentation/`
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
            Ok(request) => features::handle(request),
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
