//! Anticeil compute worker: proses CPU/memory-intensive (media/audio pipeline,
//! WebRTC worker, kalkulasi berat) dengan event bus internal.
//!
//! Arsitektur:
//! - `core/`: config, error, telemetry, event bus (+ bridge ke Elixir)
//! - `shared/`: utilitas dan tipe bersama
//! - `features/`: modul domain/data/presentation per fitur compute

pub mod core;
pub mod features;
pub mod shared;

use crate::core::events::event_bus::{EventBus, EventEnvelope};

#[tokio::main(flavor = "current_thread")]
async fn main() {
    core::telemetry::init_logging();

    let bus = EventBus::new(256);
    let mut receiver = bus.subscribe();

    let worker_bus = bus.clone();
    tokio::spawn(async move {
        while let Ok(event) = receiver.recv().await {
            handle_event(&worker_bus, event);
        }
    });

    let request = bus.request_compute("startup.ping", serde_json::json!({ "source": "main" }));
    bus.publish(request);

    tokio::time::sleep(std::time::Duration::from_millis(50)).await;
}

fn handle_event(bus: &EventBus, event: EventEnvelope) {
    if event.kind == "compute.request" {
        let id = event.id.clone();
        let op = event.op.clone().unwrap_or_default();
        let result = bus.result(&id, true, Some(serde_json::json!({ "handled": op })), None);
        bus.publish(result);
    }
}

