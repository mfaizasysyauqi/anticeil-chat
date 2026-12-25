//! Anticeil compute worker: proses CPU/memory-intensive (media/audio pipeline,
//! WebRTC worker, kalkulasi berat) dengan event bus internal.
//!
//! Mode headless: membaca envelope `compute.request` (JSON per baris) dari
//! stdin dan menulis `compute.result` ke stdout, sehingga Elixir dapat
//! memanggilnya lewat port/stdio tanpa Redis.
//!
//! Alur event-driven: request dipublikasikan ke `EventBus`, router fitur
//! mengonsumsinya dan mempublikasikan result, lalu writer menulis result.

use std::io::{BufRead, Write};

use anticeil_compute::core::events::event_bus::{EventBus, EventEnvelope};
use anticeil_compute::features;


fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();

    if args.first().map(String::as_str) == Some("optimize-assets") {
        std::process::exit(anticeil_compute::features::media::presentation::asset_cli::run(
            &args[1..],
        ));
    }

    if args.first().map(String::as_str) == Some("render-shop-video") {
        std::process::exit(
            anticeil_compute::features::media::presentation::shop_video_cli::run(&args[1..]),
        );
    }

    let bus = EventBus::new(256);
    let mut router = bus.subscribe();
    let mut results = bus.subscribe();

    let stdin = std::io::stdin();
    let mut stdout = std::io::stdout();

    for line in stdin.lock().lines() {
        let Ok(line) = line else { break };
        if line.trim().is_empty() {
            continue;
        }

        match serde_json::from_str::<EventEnvelope>(&line) {
            Ok(request) => {
                bus.publish(request);
                route_requests(&bus, &mut router);
                write_results(&mut results, &mut stdout);
            }
            Err(error) => {
                let response = EventEnvelope::result(
                    "unknown",
                    false,
                    None,
                    Some(format!("invalid envelope: {error}")),
                );
                write_envelope(&mut stdout, &response);
            }
        }
    }
}

fn route_requests(bus: &EventBus, router: &mut tokio::sync::broadcast::Receiver<EventEnvelope>) {
    while let Ok(event) = router.try_recv() {
        if event.kind == "compute.request" {
            bus.publish(features::handle(event));
        }
    }
}

fn write_results(
    results: &mut tokio::sync::broadcast::Receiver<EventEnvelope>,
    stdout: &mut std::io::Stdout,
) {
    while let Ok(event) = results.try_recv() {
        if event.kind == "compute.result" {
            write_envelope(stdout, &event);
        }
    }
}

fn write_envelope(stdout: &mut std::io::Stdout, envelope: &EventEnvelope) {
    let encoded = serde_json::to_string(envelope).unwrap_or_else(|_| "{}".to_string());
    let _ = writeln!(stdout, "{encoded}");
    let _ = stdout.flush();
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn request_roundtrips_through_the_bus() {
        let bus = EventBus::new(8);
        let mut router = bus.subscribe();
        let mut results = bus.subscribe();

        bus.publish(EventEnvelope::request("req_1", "ping", json!({})));
        route_requests(&bus, &mut router);

        let mut result = None;
        while let Ok(event) = results.try_recv() {
            if event.kind == "compute.result" {
                result = Some(event);
            }
        }

        let result = result.expect("result");
        assert_eq!(result.id, "req_1");
        assert_eq!(result.data.expect("data")["pong"], true);
    }
}
