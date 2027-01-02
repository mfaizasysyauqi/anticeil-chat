use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::process::{Child, Command};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

#[derive(Default)]
struct ChromeSessionState {
    port: Option<u16>,
    browser_name: Option<String>,
    child: Option<Child>,
    paused: bool,
}

static SESSION: OnceLock<Mutex<ChromeSessionState>> = OnceLock::new();

fn session_mutex() -> &'static Mutex<ChromeSessionState> {
    SESSION.get_or_init(|| Mutex::new(ChromeSessionState::default()))
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChromeConnectInfo {
    pub connected: bool,
    pub browser_name: String,
    pub port: u16,
    pub url: String,
    pub title: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChromeActionResult {
    pub success: bool,
    pub action: String,
    pub url: String,
    pub title: String,
    pub frame_base64: String,
    pub cursor_x: f64,
    pub cursor_y: f64,
    pub viewport_width: f64,
    pub viewport_height: f64,
    pub summary: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChromeActionInput {
    pub action: String,
    pub url: Option<String>,
    pub selector: Option<String>,
    pub text: Option<String>,
    pub x: Option<f64>,
    pub y: Option<f64>,
    pub delta_y: Option<f64>,
}

fn find_local_browser() -> Option<(String, PathBuf)> {
    #[cfg(target_os = "windows")]
    {
        let local_app = std::env::var("LOCALAPPDATA").unwrap_or_default();
        let pf = std::env::var("PROGRAMFILES").unwrap_or_else(|_| "C:\\Program Files".to_string());
        let pf86 = std::env::var("PROGRAMFILES(X86)")
            .unwrap_or_else(|_| "C:\\Program Files (x86)".to_string());
        let candidates = [
            (
                "Google Chrome",
                format!("{pf}\\Google\\Chrome\\Application\\chrome.exe"),
            ),
            (
                "Google Chrome",
                format!("{pf86}\\Google\\Chrome\\Application\\chrome.exe"),
            ),
            (
                "Google Chrome",
                format!("{local_app}\\Google\\Chrome\\Application\\chrome.exe"),
            ),
            (
                "Microsoft Edge",
                format!("{pf86}\\Microsoft\\Edge\\Application\\msedge.exe"),
            ),
            (
                "Microsoft Edge",
                format!("{pf}\\Microsoft\\Edge\\Application\\msedge.exe"),
            ),
            (
                "Brave",
                format!("{pf}\\BraveSoftware\\Brave-Browser\\Application\\brave.exe"),
            ),
        ];
        for (name, p) in candidates {
            let path = PathBuf::from(&p);
            if path.exists() {
                return Some((name.to_string(), path));
            }
        }
    }
    #[cfg(target_os = "macos")]
    {
        let candidates = [
            (
                "Google Chrome",
                "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            ),
            (
                "Microsoft Edge",
                "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
            ),
            (
                "Brave",
                "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
            ),
        ];
        for (name, p) in candidates {
            let path = PathBuf::from(p);
            if path.exists() {
                return Some((name.to_string(), path));
            }
        }
    }
    #[cfg(target_os = "linux")]
    {
        let candidates = [
            ("Google Chrome", "/usr/bin/google-chrome"),
            ("Chromium", "/usr/bin/chromium"),
            ("Chromium", "/usr/bin/chromium-browser"),
        ];
        for (name, p) in candidates {
            let path = PathBuf::from(p);
            if path.exists() {
                return Some((name.to_string(), path));
            }
        }
    }
    None
}

fn automation_profile_dir() -> PathBuf {
    #[cfg(target_os = "windows")]
    let base = std::env::var("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|_| std::env::temp_dir());
    #[cfg(not(target_os = "windows"))]
    let base = std::env::var("HOME")
        .map(|h| PathBuf::from(h).join(".config"))
        .unwrap_or_else(|_| std::env::temp_dir());
    base.join("Anticeil").join("chrome-automation-profile")
}

fn pick_free_port() -> u16 {
    for p in 9222..=9240 {
        if TcpListener::bind(("127.0.0.1", p)).is_ok() {
            return p;
        }
    }
    9229
}

fn http_get_local(port: u16, path: &str) -> Result<String, String> {
    let mut stream =
        TcpStream::connect(("127.0.0.1", port)).map_err(|e| format!("CDP connect error: {e}"))?;
    stream.set_read_timeout(Some(Duration::from_secs(4))).ok();
    let req = format!("GET {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: close\r\n\r\n");
    stream
        .write_all(req.as_bytes())
        .map_err(|e| e.to_string())?;
    let mut buf = String::new();
    stream.read_to_string(&mut buf).map_err(|e| e.to_string())?;
    if let Some((_, body)) = buf.split_once("\r\n\r\n") {
        Ok(body.to_string())
    } else {
        Err("Invalid HTTP response from Chrome CDP".to_string())
    }
}

fn sha1_digest(data: &[u8]) -> [u8; 20] {
    let mut h: [u32; 5] = [0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0];
    let bit_len = (data.len() as u64) * 8;
    let mut msg = data.to_vec();
    msg.push(0x80);
    while msg.len() % 64 != 56 {
        msg.push(0);
    }
    msg.extend_from_slice(&bit_len.to_be_bytes());
    for chunk in msg.chunks(64) {
        let mut w = [0u32; 80];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([
                chunk[i * 4],
                chunk[i * 4 + 1],
                chunk[i * 4 + 2],
                chunk[i * 4 + 3],
            ]);
        }
        for i in 16..80 {
            w[i] = (w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]).rotate_left(1);
        }
        let [mut a, mut b, mut c, mut d, mut e] = h;
        for (i, &wi) in w.iter().enumerate() {
            let (f, k) = match i {
                0..=19 => ((b & c) | ((!b) & d), 0x5A827999u32),
                20..=39 => (b ^ c ^ d, 0x6ED9EBA1u32),
                40..=59 => ((b & c) | (b & d) | (c & d), 0x8F1BBCDCu32),
                _ => (b ^ c ^ d, 0xCA62C1D6u32),
            };
            let temp = a
                .rotate_left(5)
                .wrapping_add(f)
                .wrapping_add(e)
                .wrapping_add(k)
                .wrapping_add(wi);
            e = d;
            d = c;
            c = b.rotate_left(30);
            b = a;
            a = temp;
        }
        h[0] = h[0].wrapping_add(a);
        h[1] = h[1].wrapping_add(b);
        h[2] = h[2].wrapping_add(c);
        h[3] = h[3].wrapping_add(d);
        h[4] = h[4].wrapping_add(e);
    }
    let mut out = [0u8; 20];
    for (i, &val) in h.iter().enumerate() {
        out[i * 4..i * 4 + 4].copy_from_slice(&val.to_be_bytes());
    }
    out
}

fn ws_send_text(stream: &mut TcpStream, text: &str) -> Result<(), String> {
    let payload = text.as_bytes();
    let mut frame = Vec::with_capacity(payload.len() + 14);
    frame.push(0x81); // FIN + Text
    let mask = [0x12u8, 0x34, 0x56, 0x78];
    if payload.len() < 126 {
        frame.push(0x80 | (payload.len() as u8));
    } else if payload.len() <= 65535 {
        frame.push(0x80 | 126);
        frame.extend_from_slice(&(payload.len() as u16).to_be_bytes());
    } else {
        frame.push(0x80 | 127);
        frame.extend_from_slice(&(payload.len() as u64).to_be_bytes());
    }
    frame.extend_from_slice(&mask);
    for (i, &b) in payload.iter().enumerate() {
        frame.push(b ^ mask[i % 4]);
    }
    stream.write_all(&frame).map_err(|e| e.to_string())
}

fn ws_read_frame(stream: &mut TcpStream) -> Result<Option<String>, String> {
    let mut hdr = [0u8; 2];
    stream.read_exact(&mut hdr).map_err(|e| e.to_string())?;
    let opcode = hdr[0] & 0x0F;
    let masked = (hdr[1] & 0x80) != 0;
    let mut len = (hdr[1] & 0x7F) as u64;
    if len == 126 {
        let mut b = [0u8; 2];
        stream.read_exact(&mut b).map_err(|e| e.to_string())?;
        len = u16::from_be_bytes(b) as u64;
    } else if len == 127 {
        let mut b = [0u8; 8];
        stream.read_exact(&mut b).map_err(|e| e.to_string())?;
        len = u64::from_be_bytes(b);
    }
    let mut mask_key = [0u8; 4];
    if masked {
        stream
            .read_exact(&mut mask_key)
            .map_err(|e| e.to_string())?;
    }
    let mut data = vec![0u8; len as usize];
    stream.read_exact(&mut data).map_err(|e| e.to_string())?;
    if masked {
        for (i, b) in data.iter_mut().enumerate() {
            *b ^= mask_key[i % 4];
        }
    }
    if opcode == 0x8 {
        return Err("WebSocket closed".to_string());
    }
    if opcode == 0x9 {
        // Ping -> ignore/continue
        return Ok(None);
    }
    if opcode == 0x1 || opcode == 0x0 {
        return Ok(Some(String::from_utf8_lossy(&data).to_string()));
    }
    Ok(None)
}

struct CdpClient {
    stream: TcpStream,
    next_id: u64,
}

impl CdpClient {
    fn connect(port: u16) -> Result<Self, String> {
        let list_json = http_get_local(port, "/json/list")?;
        let targets: Vec<Value> = serde_json::from_str(&list_json).map_err(|e| e.to_string())?;
        let page_target = targets
            .into_iter()
            .find(|t| t.get("type").and_then(|v| v.as_str()) == Some("page"))
            .ok_or_else(|| "Tidak ada tab Chrome aktif yang ditemukan".to_string())?;
        let ws_url = page_target
            .get("webSocketDebuggerUrl")
            .and_then(|v| v.as_str())
            .ok_or_else(|| "webSocketDebuggerUrl tidak tersedia".to_string())?;

        let ws_path = ws_url
            .strip_prefix(&format!("ws://127.0.0.1:{port}"))
            .or_else(|| ws_url.strip_prefix(&format!("ws://localhost:{port}")))
            .ok_or_else(|| format!("Format WS CDP tidak dikenali: {ws_url}"))?;

        let mut stream = TcpStream::connect(("127.0.0.1", port)).map_err(|e| e.to_string())?;
        stream.set_read_timeout(Some(Duration::from_secs(12))).ok();
        let key = B64.encode(b"anticeil-cdp-key");
        let handshake = format!(
      "GET {ws_path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n"
    );
        stream
            .write_all(handshake.as_bytes())
            .map_err(|e| e.to_string())?;

        // Read HTTP 101 header byte-by-byte until \r\n\r\n
        let mut header_bytes = Vec::new();
        let mut byte = [0u8; 1];
        while header_bytes.len() < 8192 {
            stream.read_exact(&mut byte).map_err(|e| e.to_string())?;
            header_bytes.push(byte[0]);
            if header_bytes.ends_with(b"\r\n\r\n") {
                break;
            }
        }
        let header_str = String::from_utf8_lossy(&header_bytes);
        if !header_str.contains("101") {
            return Err(format!("Handshake WebSocket CDP gagal: {header_str}"));
        }
        let _ = sha1_digest(&[]); // keep helper referenced cleanly
        Ok(Self { stream, next_id: 1 })
    }

    fn call(&mut self, method: &str, params: Value) -> Result<Value, String> {
        let id = self.next_id;
        self.next_id += 1;
        let payload = json!({ "id": id, "method": method, "params": params }).to_string();
        ws_send_text(&mut self.stream, &payload)?;
        let start = Instant::now();
        while start.elapsed() < Duration::from_secs(12) {
            if let Some(txt) = ws_read_frame(&mut self.stream)? {
                if let Ok(val) = serde_json::from_str::<Value>(&txt) {
                    if val.get("id").and_then(|v| v.as_u64()) == Some(id) {
                        if let Some(err) = val.get("error") {
                            return Err(format!("CDP {method} error: {err}"));
                        }
                        return Ok(val.get("result").cloned().unwrap_or(Value::Null));
                    }
                }
            }
        }
        Err(format!("Timeout menunggu respons CDP {method}"))
    }
}

fn eval_json(cdp: &mut CdpClient, expr: &str) -> Result<Value, String> {
    let res = cdp.call(
        "Runtime.evaluate",
        json!({
          "expression": expr,
          "returnByValue": true,
          "awaitPromise": true
        }),
    )?;
    Ok(res.pointer("/result/value").cloned().unwrap_or(Value::Null))
}

#[tauri::command]
pub fn chrome_browser_connect() -> Result<ChromeConnectInfo, String> {
    let mut guard = session_mutex().lock().map_err(|e| e.to_string())?;
    if let Some(port) = guard.port {
        if http_get_local(port, "/json/version").is_ok() {
            let mut cdp = CdpClient::connect(port)?;
            let info = eval_json(&mut cdp, "({ url: location.href, title: document.title })")
                .unwrap_or(Value::Null);
            return Ok(ChromeConnectInfo {
                connected: true,
                browser_name: guard
                    .browser_name
                    .clone()
                    .unwrap_or_else(|| "Google Chrome".to_string()),
                port,
                url: info
                    .get("url")
                    .and_then(|v| v.as_str())
                    .unwrap_or("about:blank")
                    .to_string(),
                title: info
                    .get("title")
                    .and_then(|v| v.as_str())
                    .unwrap_or("New Tab")
                    .to_string(),
            });
        }
    }

    let (browser_name, exe_path) = find_local_browser().ok_or_else(|| {
        "Browser Chrome / Edge lokal tidak ditemukan di perangkat ini.".to_string()
    })?;
    let port = pick_free_port();
    let profile_dir = automation_profile_dir();
    let _ = std::fs::create_dir_all(&profile_dir);

    let child = Command::new(&exe_path)
        .arg(format!("--remote-debugging-port={port}"))
        .arg(format!("--user-data-dir={}", profile_dir.display()))
        .arg("--no-first-run")
        .arg("--no-default-browser-check")
        .arg("--window-size=1280,800")
        .arg("https://www.google.com")
        .spawn()
        .map_err(|e| format!("Gagal membuka {browser_name}: {e}"))?;

    let deadline = Instant::now() + Duration::from_secs(10);
    let mut ready = false;
    while Instant::now() < deadline {
        if http_get_local(port, "/json/list").is_ok() {
            ready = true;
            break;
        }
        std::thread::sleep(Duration::from_millis(250));
    }
    if !ready {
        return Err(format!(
            "{browser_name} terbuka tetapi port CDP {port} belum merespons."
        ));
    }

    guard.port = Some(port);
    guard.browser_name = Some(browser_name.clone());
    guard.child = Some(child);
    guard.paused = false;

    Ok(ChromeConnectInfo {
        connected: true,
        browser_name,
        port,
        url: "https://www.google.com".to_string(),
        title: "Google".to_string(),
    })
}

#[tauri::command]
pub fn chrome_browser_disconnect() -> Result<bool, String> {
    let mut guard = session_mutex().lock().map_err(|e| e.to_string())?;
    if let Some(mut child) = guard.child.take() {
        let _ = child.kill();
    }
    guard.port = None;
    guard.paused = false;
    Ok(true)
}

#[tauri::command]
pub fn chrome_browser_set_paused(paused: bool) -> Result<bool, String> {
    let mut guard = session_mutex().lock().map_err(|e| e.to_string())?;
    guard.paused = paused;
    Ok(guard.paused)
}

#[tauri::command]
pub fn chrome_browser_action(input: ChromeActionInput) -> Result<ChromeActionResult, String> {
    let port = {
        let guard = session_mutex().lock().map_err(|e| e.to_string())?;
        if guard.paused && input.action != "screenshot" && input.action != "read_page" {
            return Err("Otomatisasi browser sedang dijeda oleh pengguna (Paused).".to_string());
        }
        guard.port
    };

    let port = match port {
        Some(p) if http_get_local(p, "/json/version").is_ok() => p,
        _ => chrome_browser_connect()?.port,
    };

    let mut cdp = CdpClient::connect(port)?;
    let _ = cdp.call("Page.enable", json!({}));

    let mut cursor_x = input.x.unwrap_or(640.0);
    let mut cursor_y = input.y.unwrap_or(400.0);
    let mut summary = String::new();

    match input.action.as_str() {
        "open_url" | "navigate" => {
            let target = input.url.as_deref().unwrap_or("https://www.google.com");
            let safe_url = if target.starts_with("http://") || target.starts_with("https://") {
                target.to_string()
            } else {
                format!("https://{target}")
            };
            cdp.call("Page.navigate", json!({ "url": safe_url }))?;
            std::thread::sleep(Duration::from_millis(1400));
            summary = format!("Membuka halaman {safe_url}");
        }
        "click" => {
            if let Some(sel) = input.selector.as_deref() {
                let sel_json = serde_json::to_string(sel).unwrap_or_else(|_| "\"\"".to_string());
                let expr = format!(
          "(() => {{ const el = document.querySelector({sel_json}); if (!el) return null; el.scrollIntoView({{block:'center'}}); const r = el.getBoundingClientRect(); return {{ x: r.left + r.width/2, y: r.top + r.height/2 }}; }})()"
        );
                let pt = eval_json(&mut cdp, &expr)?;
                if let (Some(x), Some(y)) = (
                    pt.get("x").and_then(|v| v.as_f64()),
                    pt.get("y").and_then(|v| v.as_f64()),
                ) {
                    cursor_x = x;
                    cursor_y = y;
                } else {
                    return Err(format!("Elemen '{sel}' tidak ditemukan di halaman."));
                }
            }
            cdp.call(
                "Input.dispatchMouseEvent",
                json!({ "type": "mouseMoved", "x": cursor_x, "y": cursor_y }),
            )?;
            cdp.call("Input.dispatchMouseEvent", json!({ "type": "mousePressed", "x": cursor_x, "y": cursor_y, "button": "left", "clickCount": 1 }))?;
            cdp.call("Input.dispatchMouseEvent", json!({ "type": "mouseReleased", "x": cursor_x, "y": cursor_y, "button": "left", "clickCount": 1 }))?;
            std::thread::sleep(Duration::from_millis(700));
            summary = format!("Klik pada ({:.0}, {:.0})", cursor_x, cursor_y);
        }
        "type" => {
            if let Some(sel) = input.selector.as_deref() {
                let sel_json = serde_json::to_string(sel).unwrap_or_else(|_| "\"\"".to_string());
                let expr = format!(
          "(() => {{ const el = document.querySelector({sel_json}); if (!el) return null; el.scrollIntoView({{block:'center'}}); el.focus(); const r = el.getBoundingClientRect(); return {{ x: r.left + r.width/2, y: r.top + r.height/2 }}; }})()"
        );
                let pt = eval_json(&mut cdp, &expr)?;
                if let (Some(x), Some(y)) = (
                    pt.get("x").and_then(|v| v.as_f64()),
                    pt.get("y").and_then(|v| v.as_f64()),
                ) {
                    cursor_x = x;
                    cursor_y = y;
                    cdp.call("Input.dispatchMouseEvent", json!({ "type": "mousePressed", "x": cursor_x, "y": cursor_y, "button": "left", "clickCount": 1 }))?;
                    cdp.call("Input.dispatchMouseEvent", json!({ "type": "mouseReleased", "x": cursor_x, "y": cursor_y, "button": "left", "clickCount": 1 }))?;
                }
            }
            let txt = input.text.as_deref().unwrap_or("");
            cdp.call("Input.insertText", json!({ "text": txt }))?;
            std::thread::sleep(Duration::from_millis(450));
            summary = format!("Mengetik \"{}\"", txt);
        }
        "scroll" => {
            let dy = input.delta_y.unwrap_or(500.0);
            cdp.call("Input.dispatchMouseEvent", json!({ "type": "mouseWheel", "x": cursor_x, "y": cursor_y, "deltaX": 0, "deltaY": dy }))?;
            std::thread::sleep(Duration::from_millis(500));
            summary = format!("Scroll {} px", dy);
        }
        "read_page" => {
            let text_val = eval_json(
                &mut cdp,
                "document.body ? document.body.innerText.slice(0, 1800) : ''",
            )?;
            summary = text_val.as_str().unwrap_or("").to_string();
        }
        _ => {
            summary = "Mengambil cuplikan layar Chrome lokal".to_string();
        }
    }

    let meta = eval_json(
    &mut cdp,
    "({ url: location.href, title: document.title, w: window.innerWidth || 1280, h: window.innerHeight || 800 })",
  )
  .unwrap_or(Value::Null);

    let shot = cdp.call(
        "Page.captureScreenshot",
        json!({ "format": "jpeg", "quality": 72 }),
    )?;
    let frame_base64 = shot
        .get("data")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();

    Ok(ChromeActionResult {
        success: true,
        action: input.action,
        url: meta
            .get("url")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string(),
        title: meta
            .get("title")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string(),
        frame_base64,
        cursor_x,
        cursor_y,
        viewport_width: meta.get("w").and_then(|v| v.as_f64()).unwrap_or(1280.0),
        viewport_height: meta.get("h").and_then(|v| v.as_f64()).unwrap_or(800.0),
        summary,
    })
}
