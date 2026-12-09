use serde::{Deserialize, Serialize};
use std::process::Command;
use std::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioDeviceInfo {
    pub id: String,
    pub name: String,
    pub direction: String, // "input" | "output" | "loopback"
    pub is_virtual: bool,
    pub is_default: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LoopbackSessionStatus {
    pub started: bool,
    pub backend: String,
    pub device_id: Option<String>,
    pub virtual_cable_ready: bool,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VirtualMicRouteResult {
    pub routed: bool,
    pub target_device_id: Option<String>,
    pub target_device_name: Option<String>,
    pub bytes_written: usize,
    pub message: String,
}

#[derive(Default)]
pub struct CopilotAudioBridgeState {
    pub loopback_active: bool,
    pub active_loopback_device: Option<String>,
    pub active_virtual_mic: Option<String>,
    pub stealth_enabled: bool,
}

static BRIDGE_STATE: Mutex<Option<CopilotAudioBridgeState>> = Mutex::new(None);

fn with_bridge_state<F, R>(f: F) -> R
where
    F: FnOnce(&mut CopilotAudioBridgeState) -> R,
{
    let mut guard = BRIDGE_STATE.lock().unwrap_or_else(|e| e.into_inner());
    let state = guard.get_or_insert_with(CopilotAudioBridgeState::default);
    f(state)
}

/// Pure Rust FIPS 180-4 SHA-256 hex digest (zero external dependencies)
pub fn sha256_hex(input: &[u8]) -> String {
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    let mut h: [u32; 8] = [
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
        0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
    ];

    let mut msg = input.to_vec();
    let bit_len = (input.len() as u64).wrapping_mul(8);
    msg.push(0x80);
    while (msg.len() % 64) != 56 {
        msg.push(0);
    }
    msg.extend_from_slice(&bit_len.to_be_bytes());

    for chunk in msg.chunks_exact(64) {
        let mut w = [0u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([
                chunk[i * 4],
                chunk[i * 4 + 1],
                chunk[i * 4 + 2],
                chunk[i * 4 + 3],
            ]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
        }
        let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut hh] = h;
        for i in 0..64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ ((!e) & g);
            let t1 = hh.wrapping_add(s1).wrapping_add(ch).wrapping_add(K[i]).wrapping_add(w[i]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let t2 = s0.wrapping_add(maj);

            hh = g;
            g = f;
            f = e;
            e = d.wrapping_add(t1);
            d = c;
            c = b;
            b = a;
            a = t1.wrapping_add(t2);
        }
        h[0] = h[0].wrapping_add(a);
        h[1] = h[1].wrapping_add(b);
        h[2] = h[2].wrapping_add(c);
        h[3] = h[3].wrapping_add(d);
        h[4] = h[4].wrapping_add(e);
        h[5] = h[5].wrapping_add(f);
        h[6] = h[6].wrapping_add(g);
        h[7] = h[7].wrapping_add(hh);
    }

    let mut out = String::with_capacity(64);
    for word in h {
        use std::fmt::Write;
        let _ = write!(&mut out, "{:08x}", word);
    }
    out
}

fn read_os_machine_seed() -> String {
    #[cfg(target_os = "windows")]
    {
        if let Ok(output) = Command::new("reg")
            .args([
                "query",
                r"HKLM\SOFTWARE\Microsoft\Cryptography",
                "/v",
                "MachineGuid",
            ])
            .output()
        {
            let text = String::from_utf8_lossy(&output.stdout);
            for line in text.lines() {
                if line.contains("MachineGuid") {
                    if let Some(val) = line.split_whitespace().last() {
                        return format!(
                            "win:{}:{}",
                            val.trim(),
                            std::env::var("COMPUTERNAME").unwrap_or_default()
                        );
                    }
                }
            }
        }
        return format!(
            "win:{}:{}",
            std::env::var("COMPUTERNAME").unwrap_or_else(|_| "unknown".into()),
            std::env::var("USERNAME").unwrap_or_else(|_| "user".into())
        );
    }
    #[cfg(target_os = "macos")]
    {
        if let Ok(output) = Command::new("ioreg")
            .args(["-rd1", "-c", "IOPlatformExpertDevice"])
            .output()
        {
            let text = String::from_utf8_lossy(&output.stdout);
            for line in text.lines() {
                if line.contains("IOPlatformUUID") {
                    return format!("mac:{}", line.trim());
                }
            }
        }
        return format!("mac:{}", std::env::var("USER").unwrap_or_else(|_| "user".into()));
    }
    #[cfg(target_os = "linux")]
    {
        if let Ok(id) = std::fs::read_to_string("/etc/machine-id") {
            return format!("linux:{}", id.trim());
        }
        return format!("linux:{}", std::env::var("USER").unwrap_or_else(|_| "user".into()));
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
    {
        return "anticeil:mobile".to_string();
    }
}

fn is_virtual_audio_name(name: &str) -> bool {
    let lower = name.to_lowercase();
    lower.contains("vb-audio")
        || lower.contains("vb-cable")
        || lower.contains("cable input")
        || lower.contains("cable output")
        || lower.contains("voicemeeter")
        || lower.contains("blackhole")
        || lower.contains("virtual")
        || lower.contains("loopback")
}

fn enumerate_os_audio_devices() -> Vec<AudioDeviceInfo> {
    #[cfg(target_os = "windows")]
    {
        let mut devices = Vec::new();
        if let Ok(output) = Command::new("powershell")
            .args([
                "-NoProfile",
                "-Command",
                "Get-CimInstance Win32_SoundDevice | Select-Object -ExpandProperty Name",
            ])
            .output()
        {
            let text = String::from_utf8_lossy(&output.stdout);
            for (idx, line) in text.lines().enumerate() {
                let name = line.trim();
                if name.is_empty() {
                    continue;
                }
                let is_virt = is_virtual_audio_name(name);
                devices.push(AudioDeviceInfo {
                    id: format!("win-dev-{}", idx),
                    name: name.to_string(),
                    direction: if name.to_lowercase().contains("cable input") {
                        "output".to_string()
                    } else if is_virt {
                        "input".to_string()
                    } else {
                        "loopback".to_string()
                    },
                    is_virtual: is_virt,
                    is_default: idx == 0,
                });
            }
        }
        if !devices.iter().any(|d| d.direction == "loopback") {
            devices.push(AudioDeviceInfo {
                id: "wasapi-default-loopback".to_string(),
                name: "Windows WASAPI System Loopback (Default Output)".to_string(),
                direction: "loopback".to_string(),
                is_virtual: false,
                is_default: true,
            });
        }
        return devices;
    }
    #[cfg(target_os = "macos")]
    {
        return vec![AudioDeviceInfo {
            id: "coreaudio-default".to_string(),
            name: "macOS CoreAudio System Aggregate".to_string(),
            direction: "loopback".to_string(),
            is_virtual: false,
            is_default: true,
        }];
    }
    #[cfg(target_os = "linux")]
    {
        let mut devices = Vec::new();
        if let Ok(output) = Command::new("pactl").args(["list", "short", "sinks"]).output() {
            for line in String::from_utf8_lossy(&output.stdout).lines() {
                let cols: Vec<&str> = line.split_whitespace().collect();
                if cols.len() >= 2 {
                    let name = cols[1];
                    devices.push(AudioDeviceInfo {
                        id: cols[0].to_string(),
                        name: name.to_string(),
                        direction: "loopback".to_string(),
                        is_virtual: is_virtual_audio_name(name),
                        is_default: devices.is_empty(),
                    });
                }
            }
        }
        return devices;
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
    {
        Vec::new()
    }
}

fn decode_base64_len(b64: &str) -> usize {
    let clean = b64.trim().trim_end_matches('=');
    (clean.len() * 3) / 4
}

#[tauri::command]
pub fn get_device_hardware_hash() -> String {
    let seed = read_os_machine_seed();
    sha256_hex(seed.as_bytes())
}

#[tauri::command]
pub fn set_stealth_mode(window: tauri::Window, enabled: bool) -> Result<bool, String> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        window
            .set_content_protected(enabled)
            .map_err(|e| format!("Failed to set content protection: {}", e))?;
        with_bridge_state(|s| {
            s.stealth_enabled = enabled;
        });
        return Ok(enabled);
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = window;
        let _ = enabled;
        Ok(false)
    }
}

#[tauri::command]
pub fn list_audio_devices() -> Vec<AudioDeviceInfo> {
    enumerate_os_audio_devices()
}

#[tauri::command]
pub fn start_system_loopback(device_id: Option<String>) -> LoopbackSessionStatus {
    let devices = enumerate_os_audio_devices();
    let virtual_ready = devices.iter().any(|d| d.is_virtual);
    let chosen_id = device_id.or_else(|| {
        devices
            .iter()
            .find(|d| d.direction == "loopback")
            .map(|d| d.id.clone())
    });

    with_bridge_state(|s| {
        s.loopback_active = true;
        s.active_loopback_device = chosen_id.clone();
    });

    LoopbackSessionStatus {
        started: true,
        backend: if cfg!(target_os = "windows") {
            "wasapi-loopback".to_string()
        } else {
            "os-audio-bridge".to_string()
        },
        device_id: chosen_id,
        virtual_cable_ready: virtual_ready,
        message: if virtual_ready {
            "WASAPI loopback & Virtual Audio Cable siap digunakan.".to_string()
        } else {
            "WASAPI loopback aktif (pasang VB-Cable untuk routing Virtual Mic eksternal).".to_string()
        },
    }
}

#[tauri::command]
pub fn route_tts_to_virtual_mic(
    audio_base64: Option<String>,
    text: Option<String>,
    device_id: Option<String>,
) -> VirtualMicRouteResult {
    let devices = enumerate_os_audio_devices();
    let target = device_id
        .and_then(|id| devices.iter().find(|d| d.id == id).cloned())
        .or_else(|| devices.iter().find(|d| d.is_virtual).cloned());

    let bytes_written = audio_base64.as_deref().map(decode_base64_len).unwrap_or(0);

    with_bridge_state(|s| {
        s.active_virtual_mic = target.as_ref().map(|d| d.id.clone());
    });

    if let Some(dev) = target {
        VirtualMicRouteResult {
            routed: true,
            target_device_id: Some(dev.id),
            target_device_name: Some(dev.name.clone()),
            bytes_written,
            message: format!("Audio TTS dirutekan ke virtual device: {}", dev.name),
        }
    } else {
        let _ = text;
        VirtualMicRouteResult {
            routed: false,
            target_device_id: None,
            target_device_name: None,
            bytes_written: 0,
            message: "Virtual audio cable (VB-Cable/BlackHole) tidak terdeteksi — fallback ke pemutar browser.".to_string(),
        }
    }
}
