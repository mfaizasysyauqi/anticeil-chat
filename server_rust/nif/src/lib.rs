//! NIF tipis di atas `anticeil_compute`: hanya op mikro yang boleh berjalan di
//! scheduler BEAM. Op berat (CV/PDF) tetap di port worker karena bisa memblokir
//! scheduler.

use anticeil_compute::core::events::event_bus::EventEnvelope;
use anticeil_compute::features;

const NIF_OPS: &[&str] = &[
    "ping",
    "content.detect_spam",
    "content.classify_sensitivity",
    "content.evaluate_message",
    "media.detect_type",
];

#[rustler::nif]
fn supports(op: String) -> bool {
    is_allowed(&op)
}

#[rustler::nif]
fn compute(op: String, payload_json: String) -> Result<String, String> {
    if !is_allowed(&op) {
        return Err(format!("op {op} tidak diizinkan berjalan di NIF"));
    }

    let payload: serde_json::Value =
        serde_json::from_str(&payload_json).map_err(|error| error.to_string())?;

    let response = features::handle(EventEnvelope::request("nif", op, payload));

    match (response.ok, response.data, response.error) {
        (Some(true), Some(data), _) => {
            serde_json::to_string(&data).map_err(|error| error.to_string())
        }
        (_, _, Some(error)) => Err(error),
        _ => Err("invalid compute response".to_string()),
    }
}

fn is_allowed(op: &str) -> bool {
    NIF_OPS.contains(&op)
}

rustler::init!("Elixir.Anticeil.Shared.Compute.Native");
