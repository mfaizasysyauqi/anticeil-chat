//! Event bus internal berbasis `tokio::sync::broadcast` plus envelope standar
//! yang sama dengan kontrak Elixir <-> Rust.

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::sync::broadcast;

use crate::shared::time::now_iso;

pub const TOPIC_COMPUTE_REQUEST: &str = "compute.request";
pub const TOPIC_COMPUTE_RESULT: &str = "compute.result";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct EventEnvelope {
    #[serde(rename = "type")]
    pub kind: String,
    pub id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub op: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub payload: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ok: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub data: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
    #[serde(default)]
    pub ts: String,
}

impl EventEnvelope {
    pub fn request(id: impl Into<String>, op: impl Into<String>, payload: Value) -> Self {
        Self {
            kind: TOPIC_COMPUTE_REQUEST.to_string(),
            id: id.into(),
            op: Some(op.into()),
            payload: Some(payload),
            ok: None,
            data: None,
            error: None,
            ts: now_iso(),
        }
    }

    pub fn result(id: impl Into<String>, ok: bool, data: Option<Value>, error: Option<String>) -> Self {
        Self {
            kind: TOPIC_COMPUTE_RESULT.to_string(),
            id: id.into(),
            op: None,
            payload: None,
            ok: Some(ok),
            data,
            error,
            ts: now_iso(),
        }
    }
}

#[derive(Clone)]
pub struct EventBus {
    sender: broadcast::Sender<EventEnvelope>,
}

impl EventBus {
    pub fn new(capacity: usize) -> Self {
        let (sender, _) = broadcast::channel(capacity);
        Self { sender }
    }

    pub fn publish(&self, event: EventEnvelope) -> usize {
        self.sender.send(event).unwrap_or(0)
    }

    pub fn subscribe(&self) -> broadcast::Receiver<EventEnvelope> {
        self.sender.subscribe()
    }

    pub fn request_compute(&self, op: &str, payload: Value) -> EventEnvelope {
        EventEnvelope::request(next_id(), op, payload)
    }

    pub fn result(&self, id: &str, ok: bool, data: Option<Value>, error: Option<String>) -> EventEnvelope {
        EventEnvelope::result(id, ok, data, error)
    }
}

fn next_id() -> String {
    use std::sync::atomic::{AtomicU64, Ordering};
    static COUNTER: AtomicU64 = AtomicU64::new(1);
    let seq = COUNTER.fetch_add(1, Ordering::Relaxed);
    format!("req_{}_{}", now_iso().replace([':', '-', '.'], ""), seq)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn request_envelope_roundtrips_as_json() {
        let envelope = EventEnvelope::request("req_1", "audio.transcribe", serde_json::json!({"a": 1}));
        let json = serde_json::to_string(&envelope).expect("serialize");
        assert!(json.contains("\"type\":\"compute.request\""));
        let decoded: EventEnvelope = serde_json::from_str(&json).expect("deserialize");
        assert_eq!(decoded, envelope);
    }

    #[test]
    fn bus_delivers_events_to_subscribers() {
        let bus = EventBus::new(8);
        let mut receiver = bus.subscribe();
        let envelope = EventEnvelope::result("req_2", true, Some(serde_json::json!({"ok": true})), None);
        assert_eq!(bus.publish(envelope.clone()), 1);
        let received = receiver.try_recv().expect("event");
        assert_eq!(received.id, "req_2");
        assert_eq!(received.ok, Some(true));
    }
}
