//! Library compute Anticeil: seluruh mesin fitur (content policy, media,
//! community, copilot) yang dipakai bersama oleh binary worker dan NIF.
//!
//! - `core/`: config, error, telemetry, event bus
//! - `shared/`: utilitas dan tipe bersama
//! - `features/`: modul feature-first `domain/` -> `data/` -> `presentation/`

pub mod core;
pub mod features;
pub mod shared;
