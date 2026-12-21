//! Modul fitur compute. Setiap fitur mengikuti format Elixir:
//! `domain/` (murni) -> `data/` (mapping payload) -> `presentation/` (handler event).
//!
//! `handle/1` adalah router event-driven: satu-satunya pintu masuk adalah
//! envelope `compute.request`, dan satu-satunya keluaran adalah
//! `compute.result`. Fitur tidak memanggil fitur lain secara langsung.

pub mod community;
pub mod copilot;
pub mod media;
pub mod studio;
pub mod users;

use serde_json::Value;

use crate::core::error::{ComputeError, ComputeResult};
use crate::core::events::event_bus::EventEnvelope;

pub fn handle(event: EventEnvelope) -> EventEnvelope {
    let id = event.id.clone();
    let op = event.op.clone().unwrap_or_default();
    let payload = event.payload.unwrap_or(Value::Null);

    match dispatch(&op, payload) {
        Ok(data) => EventEnvelope::result(id, true, Some(data), None),
        Err(error) => EventEnvelope::result(id, false, None, Some(error.to_string())),
    }
}

fn dispatch(op: &str, payload: Value) -> ComputeResult<Value> {
    match op {
        op if op.starts_with("cv.") => {
            copilot::presentation::cv_handler::handle(op, payload)
        }
        op if op.starts_with("content.") => {
            users::presentation::content_policy_handler::handle(op, payload)
        }
        op if op.starts_with("media.") => {
            media::presentation::media_handler::handle(op, payload)
        }
        op if op.starts_with("community.") => {
            community::presentation::youtube_handler::handle(op, payload)
        }
        op if op.starts_with("studio.") => {
            studio::presentation::render_handler::handle(op, payload)
        }
        op if op.starts_with("users.") => users::presentation::export_handler::handle(op, payload),
        "ping" => Ok(serde_json::json!({ "pong": true })),
        _ => Err(ComputeError::InvalidPayload(format!("unknown op: {op}"))),
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn routes_cv_events() {
        let request = EventEnvelope::request(
            "req_1",
            "cv.extract",
            json!({ "rawText": "Halo CV" }),
        );
        let response = handle(request);
        assert_eq!(response.kind, "compute.result");
        assert_eq!(response.ok, Some(true));
        assert_eq!(response.data.expect("data")["text"], "Halo CV");
    }

    #[test]
    fn routes_content_events() {
        let request = EventEnvelope::request(
            "req_2",
            "content.detect_spam",
            json!({ "content": "free nitro" }),
        );
        let response = handle(request);
        assert_eq!(response.data.expect("data")["spam"], true);
    }

    #[test]
    fn reports_unknown_ops_as_errors() {
        let request = EventEnvelope::request("req_3", "nope", json!({}));
        let response = handle(request);
        assert_eq!(response.ok, Some(false));
        assert!(response.error.expect("error").contains("unknown op"));
    }
}
