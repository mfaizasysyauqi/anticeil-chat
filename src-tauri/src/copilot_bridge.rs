use serde::{Deserialize, Serialize};
use std::process::Command;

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

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ByokHttpResponse {
    pub status: u16,
    pub body: String,
    pub body_base64: Option<String>,
}

#[derive(Default)]
pub struct CopilotAudioBridgeState {
    pub loopback_active: bool,
    pub active_loopback_device: Option<String>,
    pub active_virtual_mic: Option<String>,
    pub stealth_enabled: bool,
}

static BRIDGE_STATE: std::sync::Mutex<Option<CopilotAudioBridgeState>> = std::sync::Mutex::new(None);

fn with_bridge_state<F, R>(f: F) -> R
where
    F: FnOnce(&mut CopilotAudioBridgeState) -> R,
{
    let mut guard = BRIDGE_STATE.lock().unwrap_or_else(|e| e.into_inner());
    let state = guard.get_or_insert_with(CopilotAudioBridgeState::default);
    f(state)
}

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
        "anticeil:mobile".to_string()
    }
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

pub fn is_virtual_audio_name(name: &str) -> bool {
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

pub fn resample_linear(samples: &[f32], from_rate: u32, to_rate: u32) -> Vec<f32> {
    if samples.is_empty() || from_rate == 0 || to_rate == 0 || from_rate == to_rate {
        return samples.to_vec();
    }
    let ratio = from_rate as f64 / to_rate as f64;
    let out_len = ((samples.len() as f64) / ratio).floor() as usize;
    let mut out = Vec::with_capacity(out_len);
    for i in 0..out_len {
        let pos = i as f64 * ratio;
        let idx = pos.floor() as usize;
        let frac = (pos - idx as f64) as f32;
        let a = samples[idx.min(samples.len() - 1)];
        let b = samples[(idx + 1).min(samples.len() - 1)];
        out.push(a + (b - a) * frac);
    }
    out
}

pub fn downmix_to_mono(interleaved: &[f32], channels: usize) -> Vec<f32> {
    if channels <= 1 {
        return interleaved.to_vec();
    }
    interleaved
        .chunks(channels)
        .map(|frame| frame.iter().sum::<f32>() / frame.len() as f32)
        .collect()
}

pub fn rms_level(samples: &[f32]) -> f32 {
    if samples.is_empty() {
        return 0.0;
    }
    let sum = samples.iter().map(|s| s * s).sum::<f32>();
    (sum / samples.len() as f32).sqrt()
}

pub fn encode_wav_pcm16(samples: &[i16], sample_rate: u32) -> Vec<u8> {
    let data_len = (samples.len() * 2) as u32;
    let byte_rate = sample_rate * 2;
    let mut out = Vec::with_capacity(44 + data_len as usize);
    out.extend_from_slice(b"RIFF");
    out.extend_from_slice(&(36 + data_len).to_le_bytes());
    out.extend_from_slice(b"WAVE");
    out.extend_from_slice(b"fmt ");
    out.extend_from_slice(&16u32.to_le_bytes());
    out.extend_from_slice(&1u16.to_le_bytes());
    out.extend_from_slice(&1u16.to_le_bytes());
    out.extend_from_slice(&sample_rate.to_le_bytes());
    out.extend_from_slice(&byte_rate.to_le_bytes());
    out.extend_from_slice(&2u16.to_le_bytes());
    out.extend_from_slice(&16u16.to_le_bytes());
    out.extend_from_slice(b"data");
    out.extend_from_slice(&data_len.to_le_bytes());
    for sample in samples {
        out.extend_from_slice(&sample.to_le_bytes());
    }
    out
}

pub struct VadSegmenter {
    sample_rate: u32,
    threshold: f32,
    min_speech_ms: u32,
    silence_ms: u32,
    max_segment_ms: u32,
    pending: Vec<i16>,
    buffer: Vec<i16>,
    speech_ms: u32,
    silence_ms_run: u32,
    in_speech: bool,
}

impl VadSegmenter {
    pub fn new(sample_rate: u32) -> Self {
        Self {
            sample_rate,
            threshold: 0.018,
            min_speech_ms: 300,
            silence_ms: 700,
            max_segment_ms: 9_000,
            pending: Vec::new(),
            buffer: Vec::new(),
            speech_ms: 0,
            silence_ms_run: 0,
            in_speech: false,
        }
    }

    pub fn push(&mut self, samples: &[i16]) -> Option<Vec<i16>> {
        self.pending.extend_from_slice(samples);
        let block = (self.sample_rate / 100).max(1) as usize;
        let mut finished: Option<Vec<i16>> = None;

        while self.pending.len() >= block {
            let chunk: Vec<i16> = self.pending.drain(..block).collect();
            let floats: Vec<f32> = chunk.iter().map(|s| *s as f32 / 32768.0).collect();
            let level = rms_level(&floats);
            let is_voice = level >= self.threshold;

            if is_voice {
                self.in_speech = true;
                self.speech_ms += 10;
                self.silence_ms_run = 0;
            } else if self.in_speech {
                self.silence_ms_run += 10;
            }

            if self.in_speech {
                self.buffer.extend_from_slice(&chunk);
                let long_enough = self.speech_ms >= self.min_speech_ms;
                let silence_done = self.silence_ms_run >= self.silence_ms;
                let too_long = self.buffer.len() as u32 * 1000 / self.sample_rate >= self.max_segment_ms;
                if long_enough && (silence_done || too_long) {
                    finished = Some(std::mem::take(&mut self.buffer));
                    self.speech_ms = 0;
                    self.silence_ms_run = 0;
                    self.in_speech = false;
                }
            } else {
                self.buffer.clear();
            }
        }

        finished
    }
}

#[cfg(target_os = "windows")]
mod native {
    use super::*;
    use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
    use std::collections::VecDeque;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::{Arc, Mutex};
    use std::time::Duration;
    use tauri::Emitter;
    use windows::core::{PWSTR, HSTRING};
    use windows::Win32::Devices::FunctionDiscovery::PKEY_Device_FriendlyName;
    use windows::Win32::Foundation::PROPERTYKEY;
    use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
    use windows::Win32::Media::Audio::{
        eCapture, eConsole, eRender, IAudioCaptureClient, IAudioClient,
        IAudioRenderClient, IMMDevice, IMMDeviceCollection, IMMDeviceEnumerator,
        MMDeviceEnumerator, AUDCLNT_BUFFERFLAGS_SILENT, AUDCLNT_SHAREMODE_SHARED,
        AUDCLNT_STREAMFLAGS_LOOPBACK, DEVICE_STATE_ACTIVE, WAVEFORMATEX,
    };
    use windows::Win32::System::Com::StructuredStorage::{
        PropVariantToStringAlloc, PROPVARIANT,
    };
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, CLSCTX_ALL,
        COINIT_MULTITHREADED, STGM_READ,
    };
    use windows::Win32::UI::Shell::PropertiesSystem::IPropertyStore;

    const TARGET_SAMPLE_RATE: u32 = 16_000;

    struct LoopbackSession {
        stop: Arc<AtomicBool>,
        join: Option<std::thread::JoinHandle<()>>,
    }

    struct RenderSession {
        stop: Arc<AtomicBool>,
        queue: Arc<Mutex<VecDeque<(Vec<f32>, u32)>>>,
        device_id: String,
        join: Option<std::thread::JoinHandle<()>>,
    }

    static LOOPBACK_SESSION: Mutex<Option<LoopbackSession>> = Mutex::new(None);
    static RENDER_SESSION: Mutex<Option<RenderSession>> = Mutex::new(None);

    struct ComGuard {
        release: bool,
    }

    impl ComGuard {
        fn new() -> Self {
            let release = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) }.is_ok();
            Self { release }
        }
    }

    impl Drop for ComGuard {
        fn drop(&mut self) {
            if self.release {
                unsafe { CoUninitialize() };
            }
        }
    }

    fn wide_ptr_to_string(ptr: PWSTR) -> String {
        if ptr.is_null() {
            return String::new();
        }
        unsafe {
            let value = ptr.to_string().unwrap_or_default();
            CoTaskMemFree(Some(ptr.0 as *const _));
            value
        }
    }

    fn device_id(device: &IMMDevice) -> String {
        unsafe { device.GetId().map(wide_ptr_to_string).unwrap_or_default() }
    }

    fn device_friendly_name(device: &IMMDevice) -> String {
        unsafe {
            let store: IPropertyStore = match device.OpenPropertyStore(STGM_READ) {
                Ok(store) => store,
                Err(_) => return String::new(),
            };
            let key: PROPERTYKEY = PKEY_Device_FriendlyName;
            let value: PROPVARIANT = match store.GetValue(&key) {
                Ok(value) => value,
                Err(_) => return String::new(),
            };
            match PropVariantToStringAlloc(&value) {
                Ok(name) => wide_ptr_to_string(name),
                Err(_) => String::new(),
            }
        }
    }

    fn enumerator() -> Option<IMMDeviceEnumerator> {
        unsafe { CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).ok() }
    }

    fn collect_endpoints(dataflow: windows::Win32::Media::Audio::EDataFlow) -> Vec<(IMMDevice, String, String)> {
        let mut result = Vec::new();
        let Some(enumerator) = enumerator() else {
            return result;
        };
        unsafe {
            let collection: IMMDeviceCollection =
                match enumerator.EnumAudioEndpoints(dataflow, DEVICE_STATE_ACTIVE) {
                    Ok(collection) => collection,
                    Err(_) => return result,
                };
            let count = collection.GetCount().unwrap_or(0);
            for index in 0..count {
                if let Ok(device) = collection.Item(index) {
                    let id = device_id(&device);
                    let name = device_friendly_name(&device);
                    result.push((device, id, name));
                }
            }
        }
        result
    }

    fn default_endpoint_id(dataflow: windows::Win32::Media::Audio::EDataFlow) -> Option<String> {
        unsafe {
            let enumerator = enumerator()?;
            let device = enumerator.GetDefaultAudioEndpoint(dataflow, eConsole).ok()?;
            Some(device_id(&device))
        }
    }

    pub fn list_audio_devices() -> Vec<AudioDeviceInfo> {
        let _com = ComGuard::new();
        let mut devices = Vec::new();
        let default_input = default_endpoint_id(eCapture);
        let default_output = default_endpoint_id(eRender);

        for (_, id, name) in collect_endpoints(eCapture) {
            devices.push(AudioDeviceInfo {
                is_default: default_input.as_deref() == Some(id.as_str()),
                is_virtual: is_virtual_audio_name(&name),
                id,
                name,
                direction: "input".to_string(),
            });
        }
        for (_, id, name) in collect_endpoints(eRender) {
            let is_default = default_output.as_deref() == Some(id.as_str());
            devices.push(AudioDeviceInfo {
                id: id.clone(),
                name: format!("{} (Loopback)", name),
                direction: "loopback".to_string(),
                is_virtual: false,
                is_default,
            });
            devices.push(AudioDeviceInfo {
                is_default,
                is_virtual: is_virtual_audio_name(&name),
                id,
                name,
                direction: "output".to_string(),
            });
        }
        devices
    }

    fn has_virtual_output() -> bool {
        collect_endpoints(eRender)
            .iter()
            .any(|(_, _, name)| is_virtual_audio_name(name))
    }

    pub fn start_system_loopback(
        app: tauri::AppHandle,
        device_id: Option<String>,
    ) -> LoopbackSessionStatus {
        let _com = ComGuard::new();
        stop_loopback_session();

        let stop = Arc::new(AtomicBool::new(false));
        let stop_flag = stop.clone();
        let requested_device = device_id.clone();
        let app_handle = app.clone();
        let virtual_ready = has_virtual_output();
        let (ready_tx, ready_rx) = std::sync::mpsc::channel::<Result<(), String>>();

        let join = std::thread::spawn(move || {
            run_loopback_capture(app_handle, stop_flag, requested_device, ready_tx);
        });

        let setup = ready_rx.recv_timeout(Duration::from_secs(3));
        let started = match setup {
            Ok(Ok(())) => true,
            Ok(Err(message)) => {
                let _ = join.join();
                return LoopbackSessionStatus {
                    started: false,
                    backend: "wasapi-loopback".to_string(),
                    device_id,
                    virtual_cable_ready: virtual_ready,
                    message,
                };
            }
            Err(_) => true,
        };

        if started {
            with_bridge_state(|s| {
                s.loopback_active = true;
                s.active_loopback_device = device_id.clone();
            });
            *LOOPBACK_SESSION.lock().unwrap_or_else(|e| e.into_inner()) = Some(LoopbackSession {
                stop,
                join: Some(join),
            });
        }

        LoopbackSessionStatus {
            started,
            backend: "wasapi-loopback".to_string(),
            device_id,
            virtual_cable_ready: virtual_ready,
            message: if virtual_ready {
                "WASAPI loopback aktif & virtual audio cable terdeteksi.".to_string()
            } else {
                "WASAPI loopback aktif (pasang VB-Cable untuk injeksi Virtual Mic).".to_string()
            },
        }
    }

    fn stop_loopback_session() {
        let session = LOOPBACK_SESSION
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .take();
        if let Some(mut session) = session {
            session.stop.store(true, Ordering::SeqCst);
            if let Some(join) = session.join.take() {
                let _ = join.join();
            }
            with_bridge_state(|s| {
                s.loopback_active = false;
                s.active_loopback_device = None;
            });
        }
    }

    pub fn stop_system_loopback() {
        stop_loopback_session();
    }

    fn run_loopback_capture(
        app: tauri::AppHandle,
        stop: Arc<AtomicBool>,
        requested_device: Option<String>,
        ready: std::sync::mpsc::Sender<Result<(), String>>,
    ) {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let setup = init_loopback_client(requested_device);
            let (client, capture, format, format_ptr) = match setup {
                Ok(parts) => parts,
                Err(message) => {
                    let _ = ready.send(Err(message));
                    CoUninitialize();
                    return;
                }
            };
            let _ = ready.send(Ok(()));

            let channels = format.nChannels as usize;
            let mix_rate = format.nSamplesPerSec;
            let bits = format.wBitsPerSample as usize;
            let mut segmenter = VadSegmenter::new(TARGET_SAMPLE_RATE);
            let mut last_level_emit = std::time::Instant::now();

            while !stop.load(Ordering::SeqCst) {
                let mut packet = capture.GetNextPacketSize().unwrap_or(0);
                while packet > 0 {
                    let mut data: *mut u8 = std::ptr::null_mut();
                    let mut frames: u32 = 0;
                    let mut flags: u32 = 0;
                    if capture
                        .GetBuffer(&mut data, &mut frames, &mut flags, None, None)
                        .is_err()
                    {
                        break;
                    }
                    if frames > 0 {
                        let interleaved = if flags & AUDCLNT_BUFFERFLAGS_SILENT.0 as u32 != 0
                            || data.is_null()
                        {
                            vec![0.0f32; frames as usize * channels]
                        } else {
                            read_frames(data, frames as usize, channels, bits)
                        };
                        let mono = downmix_to_mono(&interleaved, channels);
                        let level = rms_level(&mono);

                        if last_level_emit.elapsed() >= Duration::from_millis(100) {
                            last_level_emit = std::time::Instant::now();
                            let scaled = (level * 900.0).min(100.0).round() as i32;
                            let _ = app.emit("copilot://loopback-level", scaled);
                        }

                        let resampled = resample_linear(&mono, mix_rate, TARGET_SAMPLE_RATE);
                        let pcm16: Vec<i16> = resampled
                            .iter()
                            .map(|s| (s.clamp(-1.0, 1.0) * 32767.0) as i16)
                            .collect();
                        if let Some(segment) = segmenter.push(&pcm16) {
                            let wav = encode_wav_pcm16(&segment, TARGET_SAMPLE_RATE);
                            let payload = serde_json::json!({
                                "audioBase64": B64.encode(wav),
                                "mimeType": "audio/wav",
                                "durationMs": segment.len() as u64 * 1000 / TARGET_SAMPLE_RATE as u64,
                            });
                            let _ = app.emit("copilot://loopback-segment", payload);
                        }
                    }
                    let _ = capture.ReleaseBuffer(frames);
                    packet = capture.GetNextPacketSize().unwrap_or(0);
                }
                std::thread::sleep(Duration::from_millis(10));
            }

            let _ = client.Stop();
            CoTaskMemFree(Some(format_ptr as *const _));
            CoUninitialize();
        }
    }

    pub(crate) unsafe fn init_loopback_client(
        requested_device: Option<String>,
    ) -> Result<(IAudioClient, IAudioCaptureClient, WAVEFORMATEX, *mut WAVEFORMATEX), String> {
        unsafe {
            let enumerator = enumerator().ok_or("IMMDeviceEnumerator tidak tersedia")?;
            let device = match requested_device {
                Some(id) if !id.is_empty() => enumerator
                    .GetDevice(&HSTRING::from(id.as_str()))
                    .map_err(|e| e.message().to_string())?,
                _ => enumerator
                    .GetDefaultAudioEndpoint(eRender, eConsole)
                    .map_err(|e| e.message().to_string())?,
            };
            let client: IAudioClient = device
                .Activate(CLSCTX_ALL, None)
                .map_err(|e| e.message().to_string())?;
            let format_ptr: *mut WAVEFORMATEX = client
                .GetMixFormat()
                .map_err(|e| e.message().to_string())?;
            let format = *format_ptr;
            client
                .Initialize(
                    AUDCLNT_SHAREMODE_SHARED,
                    AUDCLNT_STREAMFLAGS_LOOPBACK,
                    0,
                    0,
                    format_ptr,
                    None,
                )
                .map_err(|e| e.message().to_string())?;
            let capture: IAudioCaptureClient = client
                .GetService()
                .map_err(|e| e.message().to_string())?;
            client.Start().map_err(|e| e.message().to_string())?;
            Ok((client, capture, format, format_ptr))
        }
    }

    pub(crate) unsafe fn read_frames(
        data: *mut u8,
        frames: usize,
        channels: usize,
        bits: usize,
    ) -> Vec<f32> {
        let total = frames * channels;
        let mut out = Vec::with_capacity(total);
        if bits == 32 {
            let src = unsafe { std::slice::from_raw_parts(data as *const f32, total) };
            out.extend_from_slice(src);
        } else if bits == 16 {
            let src = unsafe { std::slice::from_raw_parts(data as *const i16, total) };
            out.extend(src.iter().map(|s| *s as f32 / 32768.0));
        }
        out
    }

    pub fn route_tts_to_virtual_mic(
        pcm_base64: String,
        sample_rate: u32,
        device_id: Option<String>,
    ) -> VirtualMicRouteResult {
        let _com = ComGuard::new();
        let raw = match B64.decode(pcm_base64.as_bytes()) {
            Ok(raw) => raw,
            Err(_) => {
                return VirtualMicRouteResult {
                    routed: false,
                    target_device_id: None,
                    target_device_name: None,
                    bytes_written: 0,
                    message: "Payload PCM tidak valid.".to_string(),
                }
            }
        };
        let samples: Vec<f32> = raw
            .chunks_exact(4)
            .map(|c| f32::from_le_bytes([c[0], c[1], c[2], c[3]]))
            .collect();
        if samples.is_empty() {
            return VirtualMicRouteResult {
                routed: false,
                target_device_id: None,
                target_device_name: None,
                bytes_written: 0,
                message: "Tidak ada sampel PCM untuk diputar.".to_string(),
            };
        }

        let renders = collect_endpoints(eRender);
        let wanted = device_id.as_deref();
        let target = renders
            .iter()
            .find(|(_, id, _)| wanted.is_some_and(|w| w == id))
            .or_else(|| {
                renders
                    .iter()
                    .find(|(_, _, name)| is_virtual_audio_name(name))
            });
        let Some((_, target_id, target_name)) = target else {
            return VirtualMicRouteResult {
                routed: false,
                target_device_id: None,
                target_device_name: None,
                bytes_written: 0,
                message: "Virtual audio cable (VB-Cable/BlackHole) tidak terdeteksi - fallback ke pemutar browser.".to_string(),
            };
        };
        let target_id = target_id.clone();
        let target_name = target_name.clone();

        let mut guard = RENDER_SESSION.lock().unwrap_or_else(|e| e.into_inner());
        let restart = guard
            .as_ref()
            .map(|session| session.device_id != target_id)
            .unwrap_or(true);
        if restart {
            if let Some(mut old) = guard.take() {
                old.stop.store(true, Ordering::SeqCst);
                if let Some(join) = old.join.take() {
                    let _ = join.join();
                }
            }
            let stop = Arc::new(AtomicBool::new(false));
            let queue: Arc<Mutex<VecDeque<(Vec<f32>, u32)>>> = Arc::new(Mutex::new(VecDeque::new()));
            let stop_flag = stop.clone();
            let queue_ref = queue.clone();
            let render_device = target_id.clone();
            let (ready_tx, ready_rx) = std::sync::mpsc::channel::<Result<(), String>>();
            let join = std::thread::spawn(move || {
                run_render_stream(render_device, stop_flag, queue_ref, ready_tx);
            });
            if let Ok(Err(message)) = ready_rx.recv_timeout(Duration::from_secs(3)) {
                stop.store(true, Ordering::SeqCst);
                let _ = join.join();
                return VirtualMicRouteResult {
                    routed: false,
                    target_device_id: Some(target_id),
                    target_device_name: Some(target_name),
                    bytes_written: 0,
                    message,
                };
            }
            *guard = Some(RenderSession {
                stop,
                queue,
                device_id: target_id.clone(),
                join: Some(join),
            });
            with_bridge_state(|s| {
                s.active_virtual_mic = Some(target_id.clone());
            });
        }

        if let Some(session) = guard.as_ref() {
            session
                .queue
                .lock()
                .unwrap_or_else(|e| e.into_inner())
                .push_back((samples, sample_rate.max(8000)));
        }

        VirtualMicRouteResult {
            routed: true,
            target_device_id: Some(target_id),
            target_device_name: Some(target_name.clone()),
            bytes_written: raw.len(),
            message: format!("Audio TTS dirutekan ke virtual device: {}", target_name),
        }
    }

    pub fn stop_virtual_mic() {
        let session = RENDER_SESSION
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .take();
        if let Some(mut session) = session {
            session.stop.store(true, Ordering::SeqCst);
            if let Some(join) = session.join.take() {
                let _ = join.join();
            }
            with_bridge_state(|s| {
                s.active_virtual_mic = None;
            });
        }
    }

    fn run_render_stream(
        device_id: String,
        stop: Arc<AtomicBool>,
        queue: Arc<Mutex<VecDeque<(Vec<f32>, u32)>>>,
        ready: std::sync::mpsc::Sender<Result<(), String>>,
    ) {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let setup = init_render_client(device_id);
            let (client, render, format, format_ptr, buffer_frames) = match setup {
                Ok(parts) => parts,
                Err(message) => {
                    let _ = ready.send(Err(message));
                    CoUninitialize();
                    return;
                }
            };
            let _ = ready.send(Ok(()));

            let channels = format.nChannels as usize;
            let device_rate = format.nSamplesPerSec;
            let bits = format.wBitsPerSample as usize;
            let mut current: Vec<f32> = Vec::new();
            let mut current_pos = 0usize;

            while !stop.load(Ordering::SeqCst) {
                let padding = client.GetCurrentPadding().unwrap_or(0);
                let available = buffer_frames.saturating_sub(padding);
                if available == 0 {
                    std::thread::sleep(Duration::from_millis(3));
                    continue;
                }

                if current_pos >= current.len() {
                    let next = queue
                        .lock()
                        .unwrap_or_else(|e| e.into_inner())
                        .pop_front();
                    match next {
                        Some((samples, rate)) => {
                            current = if rate == device_rate {
                                samples
                            } else {
                                resample_linear(&samples, rate, device_rate)
                            };
                            current_pos = 0;
                        }
                        None => {
                            std::thread::sleep(Duration::from_millis(3));
                            continue;
                        }
                    }
                }

                let queued = current.len() - current_pos;
                let frames = available.min(queued as u32);
                if frames == 0 {
                    continue;
                }
                let Ok(buffer) = render.GetBuffer(frames) else {
                    break;
                };
                let out = std::slice::from_raw_parts_mut(buffer, frames as usize * channels);
                if bits == 32 {
                    let out_f32 = std::slice::from_raw_parts_mut(out.as_mut_ptr() as *mut f32, out.len());
                    for frame in 0..frames as usize {
                        let sample = current[current_pos + frame];
                        for ch in 0..channels {
                            out_f32[frame * channels + ch] = sample;
                        }
                    }
                } else if bits == 16 {
                    let out_i16 = std::slice::from_raw_parts_mut(out.as_mut_ptr() as *mut i16, out.len());
                    for frame in 0..frames as usize {
                        let sample = (current[current_pos + frame].clamp(-1.0, 1.0) * 32767.0) as i16;
                        for ch in 0..channels {
                            out_i16[frame * channels + ch] = sample;
                        }
                    }
                }
                if render.ReleaseBuffer(frames, 0).is_err() {
                    break;
                }
                current_pos += frames as usize;
            }

            let _ = client.Stop();
            CoTaskMemFree(Some(format_ptr as *const _));
            CoUninitialize();
        }
    }

    pub(crate) unsafe fn init_render_client(
        device_id: String,
    ) -> Result<(IAudioClient, IAudioRenderClient, WAVEFORMATEX, *mut WAVEFORMATEX, u32), String> {
        unsafe {
            let enumerator = enumerator().ok_or("IMMDeviceEnumerator tidak tersedia")?;
            let device = enumerator
                .GetDevice(&HSTRING::from(device_id.as_str()))
                .map_err(|e| e.message().to_string())?;
            let client: IAudioClient = device
                .Activate(CLSCTX_ALL, None)
                .map_err(|e| e.message().to_string())?;
            let format_ptr: *mut WAVEFORMATEX = client
                .GetMixFormat()
                .map_err(|e| e.message().to_string())?;
            let format = *format_ptr;
            client
                .Initialize(AUDCLNT_SHAREMODE_SHARED, 0, 0, 0, format_ptr, None)
                .map_err(|e| e.message().to_string())?;
            let render: IAudioRenderClient = client
                .GetService()
                .map_err(|e| e.message().to_string())?;
            let buffer_frames = client
                .GetBufferSize()
                .map_err(|e| e.message().to_string())?;
            client.Start().map_err(|e| e.message().to_string())?;
            Ok((client, render, format, format_ptr, buffer_frames))
        }
    }

    pub fn set_physical_mic_muted(muted: bool) -> bool {
        let _com = ComGuard::new();
        unsafe {
            let Some(enumerator) = enumerator() else {
                return false;
            };
            let Ok(device) = enumerator.GetDefaultAudioEndpoint(eCapture, eConsole) else {
                return false;
            };
            let Ok(volume) = device.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None) else {
                return false;
            };
            volume.SetMute(muted, std::ptr::null()).is_ok()
        }
    }

    pub(crate) fn is_blocked_public_ip(ip: std::net::IpAddr) -> bool {
        match ip {
            std::net::IpAddr::V4(v4) => {
                v4.is_private()
                    || v4.is_loopback()
                    || v4.is_link_local()
                    || v4.is_multicast()
                    || v4.is_unspecified()
                    || v4.is_broadcast()
            }
            std::net::IpAddr::V6(v6) => {
                v6.is_loopback()
                    || v6.is_multicast()
                    || v6.is_unspecified()
                    || (v6.segments()[0] & 0xfe00) == 0xfc00
                    || (v6.segments()[0] & 0xffc0) == 0xfe80
            }
        }
    }

    pub(crate) fn validate_byok_url(raw: &str) -> Result<reqwest::Url, String> {
        use std::net::ToSocketAddrs;
        let url = reqwest::Url::parse(raw).map_err(|_| "URL tidak valid.".to_string())?;
        let host = url.host_str().ok_or("Host URL tidak valid.")?.to_string();
        match url.scheme() {
            "https" => {
                let port = url.port_or_known_default().unwrap_or(443);
                let addrs: Vec<std::net::SocketAddr> = (host.as_str(), port)
                    .to_socket_addrs()
                    .map_err(|_| "Host tidak bisa di-resolve.".to_string())?
                    .collect();
                if addrs.is_empty() {
                    return Err("Host tidak bisa di-resolve.".to_string());
                }
                if addrs.iter().any(|addr| is_blocked_public_ip(addr.ip())) {
                    return Err(
                        "Host mengarah ke jaringan privat/loopback dan diblokir.".to_string()
                    );
                }
                Ok(url)
            }
            "http" => {
                if host != "localhost" && host != "127.0.0.1" && host != "::1" && host != "[::1]" {
                    return Err(
                        "HTTP hanya diizinkan untuk server lokal (localhost). Gunakan HTTPS."
                            .to_string(),
                    );
                }
                Ok(url)
            }
            _ => Err("Hanya HTTP/HTTPS yang didukung.".to_string()),
        }
    }

    pub async fn byok_http_request(
        url: String,
        method: Option<String>,
        headers: Option<std::collections::HashMap<String, String>>,
        body: Option<String>,
    ) -> Result<ByokHttpResponse, String> {
        let checked = validate_byok_url(&url)?;
        let client = reqwest::Client::builder()
            .redirect(reqwest::redirect::Policy::none())
            .timeout(Duration::from_secs(45))
            .build()
            .map_err(|_| "Gagal membuat HTTP client.".to_string())?;

        let verb = method.unwrap_or_else(|| "GET".to_string()).to_uppercase();
        let http_method = match verb.as_str() {
            "GET" => reqwest::Method::GET,
            "POST" => reqwest::Method::POST,
            "PUT" => reqwest::Method::PUT,
            "PATCH" => reqwest::Method::PATCH,
            "DELETE" => reqwest::Method::DELETE,
            _ => return Err("Method HTTP tidak didukung.".to_string()),
        };

        let mut request = client.request(http_method, checked);
        for (key, value) in headers.unwrap_or_default() {
            request = request.header(key, value);
        }
        if let Some(body) = body {
            request = request.body(body);
        }

        let response = request
            .send()
            .await
            .map_err(|err| format!("Request gagal: {}", err))?;
        let status = response.status().as_u16();
        let bytes = response
            .bytes()
            .await
            .map_err(|_| "Gagal membaca respons provider.".to_string())?;
        let (body, body_base64) = match String::from_utf8(bytes.to_vec()) {
            Ok(text) => (text, None),
            Err(err) => {
                use base64::Engine as _;
                (
                    String::new(),
                    Some(base64::engine::general_purpose::STANDARD.encode(err.into_bytes())),
                )
            }
        };
        Ok(ByokHttpResponse { status, body, body_base64 })
    }
}

#[cfg(target_os = "windows")]
use native as platform;

#[cfg(not(target_os = "windows"))]
mod fallback {
    use super::*;

    pub fn list_audio_devices() -> Vec<AudioDeviceInfo> {
        Vec::new()
    }

    pub fn start_system_loopback(
        _app: tauri::AppHandle,
        device_id: Option<String>,
    ) -> LoopbackSessionStatus {
        LoopbackSessionStatus {
            started: false,
            backend: "unsupported".to_string(),
            device_id,
            virtual_cable_ready: false,
            message: "System loopback bridge hanya tersedia di klien desktop Windows.".to_string(),
        }
    }

    pub fn stop_system_loopback() {}

    pub fn route_tts_to_virtual_mic(
        _pcm_base64: String,
        _sample_rate: u32,
        _device_id: Option<String>,
    ) -> VirtualMicRouteResult {
        VirtualMicRouteResult {
            routed: false,
            target_device_id: None,
            target_device_name: None,
            bytes_written: 0,
            message: "Virtual mic injection hanya tersedia di klien desktop Windows.".to_string(),
        }
    }

    pub fn stop_virtual_mic() {}

    pub fn set_physical_mic_muted(_muted: bool) -> bool {
        false
    }

    pub async fn byok_http_request(
        _url: String,
        _method: Option<String>,
        _headers: Option<std::collections::HashMap<String, String>>,
        _body: Option<String>,
    ) -> Result<ByokHttpResponse, String> {
        Err("BYOK HTTP bridge hanya tersedia di klien desktop Windows.".to_string())
    }
}

#[cfg(not(target_os = "windows"))]
use fallback as platform;

#[tauri::command]
pub fn list_audio_devices() -> Vec<AudioDeviceInfo> {
    platform::list_audio_devices()
}

#[tauri::command]
pub fn start_system_loopback(
    app: tauri::AppHandle,
    device_id: Option<String>,
) -> LoopbackSessionStatus {
    platform::start_system_loopback(app, device_id)
}

#[tauri::command]
pub fn stop_system_loopback() {
    platform::stop_system_loopback()
}

#[tauri::command]
pub fn route_tts_to_virtual_mic(
    pcm_base64: String,
    sample_rate: u32,
    device_id: Option<String>,
) -> VirtualMicRouteResult {
    platform::route_tts_to_virtual_mic(pcm_base64, sample_rate, device_id)
}

#[tauri::command]
pub fn stop_virtual_mic() {
    platform::stop_virtual_mic()
}

#[tauri::command]
pub fn set_physical_mic_muted(muted: bool) -> bool {
    platform::set_physical_mic_muted(muted)
}

#[tauri::command]
pub async fn byok_http_request(
    url: String,
    method: Option<String>,
    headers: Option<std::collections::HashMap<String, String>>,
    body: Option<String>,
) -> Result<ByokHttpResponse, String> {
    platform::byok_http_request(url, method, headers, body).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resample_linear_downsamples_length() {
        let input = vec![0.5f32; 48_000];
        let out = resample_linear(&input, 48_000, 16_000);
        assert!((out.len() as i64 - 16_000).abs() <= 1);
    }

    #[test]
    fn resample_linear_is_identity_on_same_rate() {
        let input = vec![0.1f32, 0.2, 0.3];
        assert_eq!(resample_linear(&input, 16_000, 16_000), input);
    }

    #[test]
    fn downmix_averages_channels() {
        let stereo = vec![1.0f32, 0.0, 0.5, 0.5];
        assert_eq!(downmix_to_mono(&stereo, 2), vec![0.5, 0.5]);
    }

    #[test]
    fn wav_header_is_valid_riff() {
        let wav = encode_wav_pcm16(&[0, 100, -100], 16_000);
        assert_eq!(&wav[0..4], b"RIFF");
        assert_eq!(&wav[8..12], b"WAVE");
        assert_eq!(&wav[36..40], b"data");
        assert_eq!(wav.len(), 44 + 6);
    }

    #[test]
    fn vad_emits_segment_after_speech_then_silence() {
        let mut seg = VadSegmenter::new(16_000);
        let loud = vec![8_000i16; 160];
        let quiet = vec![0i16; 160];
        let mut emitted: Option<Vec<i16>> = None;
        for _ in 0..40 {
            emitted = seg.push(&loud).or(emitted);
        }
        for _ in 0..90 {
            emitted = seg.push(&quiet).or(emitted);
        }
        let segment = emitted.expect("expected a segment");
        assert!(segment.len() >= 16_000 / 1000 * 300);
    }

    #[test]
    fn vad_ignores_short_blips() {
        let mut seg = VadSegmenter::new(16_000);
        let loud = vec![8_000i16; 160];
        let quiet = vec![0i16; 160];
        for _ in 0..3 {
            assert!(seg.push(&loud).is_none());
        }
        for _ in 0..90 {
            assert!(seg.push(&quiet).is_none());
        }
    }

    #[test]
    fn virtual_audio_names_detected() {
        assert!(is_virtual_audio_name("CABLE Input (VB-Audio Virtual Cable)"));
        assert!(is_virtual_audio_name("BlackHole 2ch"));
        assert!(!is_virtual_audio_name("Realtek Speakers"));
    }

    #[cfg(target_os = "windows")]
    #[test]
    fn byok_ssrf_guard_blocks_private_targets() {
        use std::net::IpAddr;
        let blocked = [
            "127.0.0.1",
            "192.168.1.10",
            "10.0.0.5",
            "172.16.4.2",
            "169.254.169.254",
            "0.0.0.0",
        ];
        for raw in blocked {
            let ip: IpAddr = raw.parse().unwrap();
            assert!(super::native::is_blocked_public_ip(ip), "{raw} should be blocked");
        }
        let allowed: IpAddr = "8.8.8.8".parse().unwrap();
        assert!(!super::native::is_blocked_public_ip(allowed));
        let v6: IpAddr = "::1".parse().unwrap();
        assert!(super::native::is_blocked_public_ip(v6));
    }

    #[cfg(target_os = "windows")]
    #[test]
    fn byok_url_validation_rules() {
        assert!(super::native::validate_byok_url("http://localhost:11434/v1").is_ok());
        assert!(super::native::validate_byok_url("http://127.0.0.1:1234/v1").is_ok());
        assert!(super::native::validate_byok_url("http://example.com/v1").is_err());
        assert!(super::native::validate_byok_url("ftp://example.com").is_err());
        assert!(super::native::validate_byok_url("https://127.0.0.1/v1").is_err());
        assert!(super::native::validate_byok_url("https://192.168.0.2/v1").is_err());
    }

    #[cfg(target_os = "windows")]
    #[test]
    #[ignore = "requires real Windows audio endpoints"]
    fn lists_real_audio_endpoints() {
        let devices = super::native::list_audio_devices();
        println!("detected {} audio endpoints", devices.len());
        for device in &devices {
            println!("{} [{}] virtual={}", device.name, device.direction, device.is_virtual);
        }
        assert!(!devices.is_empty(), "expected at least one audio endpoint");
    }

    #[cfg(target_os = "windows")]
    #[test]
    #[ignore = "requires real Windows audio endpoints"]
    fn wasapi_loopback_client_initializes() {
        use windows::Win32::System::Com::{
            CoInitializeEx, CoTaskMemFree, CoUninitialize, COINIT_MULTITHREADED,
        };
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let (client, capture, format, format_ptr) =
                super::native::init_loopback_client(None).expect("loopback init");
            std::thread::sleep(std::time::Duration::from_millis(250));
            let mut packets = 0u32;
            let mut packet = capture.GetNextPacketSize().unwrap_or(0);
            while packet > 0 {
                let mut data = std::ptr::null_mut();
                let mut frames = 0u32;
                let mut flags = 0u32;
                if capture
                    .GetBuffer(&mut data, &mut frames, &mut flags, None, None)
                    .is_ok()
                {
                    packets += 1;
                    let _ = capture.ReleaseBuffer(frames);
                }
                packet = capture.GetNextPacketSize().unwrap_or(0);
            }
            let _ = client.Stop();
            CoTaskMemFree(Some(format_ptr as *const _));
            let rate = format.nSamplesPerSec;
            let channels = format.nChannels;
            let bits = format.wBitsPerSample;
            println!(
                "loopback format: {} Hz, {} ch, {} bits, packets read: {}",
                rate, channels, bits, packets
            );
            assert!(rate >= 8000);
            assert!(channels >= 1);
            CoUninitialize();
        }
    }

    #[cfg(target_os = "windows")]
    #[test]
    #[ignore = "requires real Windows audio endpoints"]
    fn wasapi_render_client_initializes() {
        use windows::Win32::System::Com::{
            CoInitializeEx, CoTaskMemFree, CoUninitialize, COINIT_MULTITHREADED,
        };
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let devices = super::native::list_audio_devices();
            let target = devices
                .iter()
                .find(|d| d.direction == "output" && d.is_default)
                .expect("default output device");
            let (client, render, format, format_ptr, buffer_frames) =
                super::native::init_render_client(target.id.clone()).expect("render init");
            let channels = format.nChannels as usize;
            let bytes_per_sample = format.wBitsPerSample as usize / 8;
            let frames = buffer_frames.min(480);
            let buffer = render.GetBuffer(frames).expect("render buffer");
            std::ptr::write_bytes(buffer, 0, frames as usize * channels * bytes_per_sample);
            render.ReleaseBuffer(frames, 0).expect("release buffer");
            let _ = client.Stop();
            CoTaskMemFree(Some(format_ptr as *const _));
            println!("render ok on {}: {} frames", target.name, frames);
            CoUninitialize();
        }
    }

    #[cfg(target_os = "windows")]
    #[test]
    #[ignore = "requires real Windows audio endpoints and plays a short tone"]
    fn rendered_tone_is_captured_by_loopback() {
        use windows::Win32::System::Com::{
            CoInitializeEx, CoTaskMemFree, CoUninitialize, COINIT_MULTITHREADED,
        };
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let devices = super::native::list_audio_devices();
            let target = devices
                .iter()
                .find(|d| d.direction == "output" && d.is_default)
                .expect("default output device");
            let (render_client, render, render_format, render_format_ptr, buffer_frames) =
                super::native::init_render_client(target.id.clone()).expect("render init");
            let (capture_client, capture, capture_format, capture_format_ptr) =
                super::native::init_loopback_client(None).expect("loopback init");

            let rate = render_format.nSamplesPerSec;
            let channels = render_format.nChannels as usize;
            let bits = render_format.wBitsPerSample as usize;
            let mut phase = 0.0f32;
            let step = 2.0 * std::f32::consts::PI * 440.0 / rate as f32;
            for _ in 0..80 {
                let padding = render_client.GetCurrentPadding().unwrap_or(0);
                let available = buffer_frames.saturating_sub(padding);
                let frames = available.min(480);
                if frames > 0 {
                    let buffer = render.GetBuffer(frames).expect("render buffer");
                    if bits == 32 {
                        let out = std::slice::from_raw_parts_mut(
                            buffer as *mut f32,
                            frames as usize * channels,
                        );
                        for frame in 0..frames as usize {
                            let sample = 0.35 * phase.sin();
                            phase += step;
                            for ch in 0..channels {
                                out[frame * channels + ch] = sample;
                            }
                        }
                    } else if bits == 16 {
                        let out = std::slice::from_raw_parts_mut(
                            buffer as *mut i16,
                            frames as usize * channels,
                        );
                        for frame in 0..frames as usize {
                            let sample = (0.35 * phase.sin() * 32767.0) as i16;
                            phase += step;
                            for ch in 0..channels {
                                out[frame * channels + ch] = sample;
                            }
                        }
                    }
                    render.ReleaseBuffer(frames, 0).expect("release tone");
                }
                std::thread::sleep(std::time::Duration::from_millis(5));
            }

            std::thread::sleep(std::time::Duration::from_millis(200));

            let mut peak = 0.0f32;
            let mut packet = capture.GetNextPacketSize().unwrap_or(0);
            while packet > 0 {
                let mut data = std::ptr::null_mut();
                let mut captured_frames = 0u32;
                let mut flags = 0u32;
                if capture
                    .GetBuffer(&mut data, &mut captured_frames, &mut flags, None, None)
                    .is_ok()
                {
                    let silent = windows::Win32::Media::Audio::AUDCLNT_BUFFERFLAGS_SILENT;
                    if !data.is_null() && flags & silent.0 as u32 == 0 {
                        let interleaved = super::native::read_frames(
                            data,
                            captured_frames as usize,
                            capture_format.nChannels as usize,
                            capture_format.wBitsPerSample as usize,
                        );
                        for sample in interleaved {
                            peak = peak.max(sample.abs());
                        }
                    }
                    let _ = capture.ReleaseBuffer(captured_frames);
                }
                packet = capture.GetNextPacketSize().unwrap_or(0);
            }

            let _ = render_client.Stop();
            let _ = capture_client.Stop();
            CoTaskMemFree(Some(render_format_ptr as *const _));
            CoTaskMemFree(Some(capture_format_ptr as *const _));
            println!("loopback peak captured from rendered tone: {peak:.4}");
            CoUninitialize();
            assert!(peak > 0.01, "expected to capture the rendered tone");
        }
    }
}
