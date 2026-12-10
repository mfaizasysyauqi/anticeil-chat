# Multi-stage build for Tauri app
FROM ubuntu:24.04 AS builder

# Install Rust
RUN apt-get update && apt-get install -y curl && \
    curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
ENV PATH="/root/.cargo/bin:${PATH}"

# Install Tauri system dependencies
RUN apt-get update && apt-get install -y \
    libglib2.0-dev \
    libgtk-3-dev \
    libwebkit2gtk-4.1-dev \
    libayatana-appindicator3-dev \
    librsvg2-dev \
    patchelf \
    pkg-config \
    libssl-dev \
    libdbus-1-dev \
    libgdk-pixbuf-2.0-dev \
    libpango1.0-dev \
    libatk1.0-dev \
    libatk-bridge2.0-dev \
    libcairo2-dev \
    libcups2-dev \
    libx11-dev \
    libxcomposite-dev \
    libxcursor-dev \
    libxdamage-dev \
    libxext-dev \
    libxfixes-dev \
    libxi-dev \
    libxinerama-dev \
    libxkbcommon-dev \
    libxrandr-dev \
    libwayland-dev \
    wayland-protocols \
    libgstreamer1.0-dev \
    libgstreamer-plugins-base1.0-dev \
    libsoup-3.0-dev \
    libjavascriptcoregtk-4.1-dev \
    gir1.2-gtk-3.0 \
    gir1.2-webkit2-4.1 \
    gir1.2-soup-3.0 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY src-tauri/ ./src-tauri/
COPY src-tauri/Cargo.toml src-tauri/Cargo.lock ./

# Build the Tauri app
RUN cargo build --release --manifest-path src-tauri/Cargo.toml

# Runtime stage
FROM ubuntu:24.04 AS runtime

# Install runtime dependencies
RUN apt-get update && apt-get install -y \
    libglib2.0-0 \
    libgtk-3-0 \
    libwebkit2gtk-4.1-0 \
    libayatana-appindicator3-1 \
    librsvg2-2 \
    libssl3 \
    libdbus-1-3 \
    libgdk-pixbuf-2.0-0 \
    libpango-1.0-0 \
    libatk1.0-0 \
    libatk-bridge2.0-0 \
    libcairo2 \
    libcups2 \
    libx11-6 \
    libxcomposite1 \
    libxcursor1 \
    libxdamage1 \
    libxext6 \
    libxfixes3 \
    libxi6 \
    libxinerama1 \
    libxkbcommon0 \
    libxrandr2 \
    libwayland-client0 \
    libgstreamer1.0-0 \
    libgstreamer-plugins-base1.0-0 \
    libsoup-3.0-0 \
    libjavascriptcoregtk-4.1-0 \
    gir1.2-gtk-3.0 \
    gir1.2-webkit2-4.1 \
    gir1.2-soup-3.0 \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Create non-root user (UID 1000 may exist in base image)
RUN useradd -m -u 1001 -s /bin/bash appuser || useradd -m -s /bin/bash appuser

WORKDIR /app
COPY --from=builder /app/src-tauri/target/release/app /app/anticeil-chat

# The Tauri app loads https://app.anticeil.com, so it needs a display
# For headless operation, we'd need xvfb, but this is a desktop app
# This Dockerfile is for building the binary; actual deployment is via installers

USER appuser
ENTRYPOINT ["/app/anticeil-chat"]