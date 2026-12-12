//! Modul fitur compute. Setiap fitur mengikuti `domain/` -> `data/` -> `presentation/`
//! dan berkomunikasi lewat event bus, bukan import langsung antar fitur.
//! `dispatch/2` adalah router envelope `compute.request` lintas fitur.

pub mod copilot;

use serde_json::Value;

use crate::core::error::{ComputeError, ComputeResult};

pub fn dispatch(op: &str, payload: Value) -> ComputeResult<Value> {
    match op {
        op if op.starts_with("cv.") => copilot::cv_parser::dispatch(op, payload),
        "ping" => Ok(serde_json::json!({ "pong": true })),
        _ => Err(ComputeError::InvalidPayload(format!("unknown op: {op}"))),
    }
}
