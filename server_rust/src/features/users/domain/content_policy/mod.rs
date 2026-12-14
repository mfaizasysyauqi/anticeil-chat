//! Domain content policy: heuristik spam dan klasifikasi sensitivitas pesan.
//! Murni tanpa IO, dipakai jalur kirim pesan dan automod.

pub mod automod;
pub mod patterns;
pub mod sensitivity;
pub mod spam;
