//! Error domain untuk worker compute.

use std::fmt;

#[derive(Debug)]
pub enum ComputeError {
    InvalidPayload(String),
    Upstream(String),
    Internal(String),
}

impl fmt::Display for ComputeError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidPayload(message) => write!(formatter, "invalid payload: {message}"),
            Self::Upstream(message) => write!(formatter, "upstream error: {message}"),
            Self::Internal(message) => write!(formatter, "internal error: {message}"),
        }
    }
}

impl std::error::Error for ComputeError {}

pub type ComputeResult<T> = Result<T, ComputeError>;
