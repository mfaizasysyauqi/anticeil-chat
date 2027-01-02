mod copilot_bridge;
mod chrome_browser;

#[cfg(desktop)]
use tauri::Emitter;

const OVERLAY_WINDOW_LABEL: &str = "overlay";
const OVERLAY_HOTKEY_EVENT: &str = "overlay:hotkey";

#[cfg(desktop)]
#[derive(Default)]
struct OverlayShortcutState {
  accelerator: std::sync::Mutex<String>,
}

#[cfg(target_os = "windows")]
#[derive(Default)]
struct OverlayRegionState {
  rects: std::sync::Mutex<Vec<(f64, f64, f64, f64)>>,
  active: std::sync::atomic::AtomicBool,
}

#[cfg(target_os = "windows")]
fn start_overlay_region_poller(
  window: tauri::WebviewWindow,
  state: std::sync::Arc<OverlayRegionState>,
) {
  std::thread::spawn(move || {
    use std::sync::atomic::Ordering;
    use windows::Win32::Foundation::POINT;
    use windows::Win32::UI::WindowsAndMessaging::GetCursorPos;

    let mut last_click_through: Option<bool> = None;
    loop {
      std::thread::sleep(std::time::Duration::from_millis(80));
      let active =
        window.is_visible().unwrap_or(false) && state.active.load(Ordering::Relaxed);
      let mut inside = false;
      if active {
        let mut point = POINT::default();
        if unsafe { GetCursorPos(&mut point) }.is_ok() {
          if let Ok(rects) = state.rects.lock() {
            inside = rects.iter().any(|(x, y, width, height)| {
              let pointer_x = f64::from(point.x);
              let pointer_y = f64::from(point.y);
              pointer_x >= *x
                && pointer_x <= *x + *width
                && pointer_y >= *y
                && pointer_y <= *y + *height
            });
          }
        }
      }
      let click_through = !inside;
      if last_click_through != Some(click_through) {
        let _ = window.set_ignore_cursor_events(click_through);
        last_click_through = Some(click_through);
      }
    }
  });
}

#[tauri::command]
fn set_overlay_regions(app: tauri::AppHandle, regions: Vec<Vec<f64>>, active: bool) {
  #[cfg(target_os = "windows")]
  {
    use std::sync::atomic::Ordering;
    use tauri::Manager;

    let Some(window) = app.get_webview_window(OVERLAY_WINDOW_LABEL) else {
      return;
    };
    let origin = window
      .outer_position()
      .unwrap_or(tauri::PhysicalPosition::new(0, 0));
    let scale = window.scale_factor().unwrap_or(1.0);
    let converted = regions
      .iter()
      .filter(|rect| rect.len() >= 4)
      .map(|rect| {
        (
          f64::from(origin.x) + rect[0] * scale,
          f64::from(origin.y) + rect[1] * scale,
          rect[2] * scale,
          rect[3] * scale,
        )
      })
      .collect::<Vec<_>>();
    if let Some(state) = app.try_state::<std::sync::Arc<OverlayRegionState>>() {
      if let Ok(mut rects) = state.rects.lock() {
        *rects = converted;
      }
      state.active.store(active, Ordering::Relaxed);
    }
  }
  #[cfg(not(target_os = "windows"))]
  {
    let _ = (app, regions, active);
  }
}

#[cfg(desktop)]
fn any_app_window_focused(app: &tauri::AppHandle) -> bool {
  use tauri::Manager;

  ["main", OVERLAY_WINDOW_LABEL].iter().any(|label| {
    app.get_webview_window(label)
      .and_then(|window| window.is_focused().ok())
      .unwrap_or(false)
  })
}

#[cfg(desktop)]
fn apply_overlay_shortcut(app: &tauri::AppHandle, register: bool) {
  use tauri::Manager;
  use tauri_plugin_global_shortcut::GlobalShortcutExt;

  let accelerator = app
    .state::<OverlayShortcutState>()
    .accelerator
    .lock()
    .map(|value| value.clone())
    .unwrap_or_default();
  let manager = app.global_shortcut();
  let _ = manager.unregister_all();
  if !register || accelerator.trim().is_empty() {
    return;
  }
  let normalized = accelerator.replace("META", "SUPER");
  let _ = manager.register(normalized.as_str());
}

#[tauri::command]
fn set_overlay_shortcut(app: tauri::AppHandle, accelerator: String) -> Result<bool, String> {
  #[cfg(desktop)]
  {
    use tauri::Manager;
    if let Ok(mut current) = app.state::<OverlayShortcutState>().accelerator.lock() {
      *current = accelerator;
    }
    apply_overlay_shortcut(&app, !any_app_window_focused(&app));
    Ok(true)
  }
  #[cfg(not(desktop))]
  {
    let _ = (app, accelerator);
    Ok(false)
  }
}

#[tauri::command]
fn show_overlay_window(app: tauri::AppHandle, url: String) -> Result<(), String> {
  #[cfg(desktop)]
  {
    use tauri::Manager;

    let Some(window) = app.get_webview_window(OVERLAY_WINDOW_LABEL) else {
      return Ok(());
    };
    if let Ok(target) = url.parse::<tauri::Url>() {
      let needs_navigation = window
        .url()
        .map(|current| current != target)
        .unwrap_or(true);
      if needs_navigation {
        let _ = window.navigate(target);
      }
    }
    let _ = window.show();
    Ok(())
  }
  #[cfg(not(desktop))]
  {
    let _ = (app, url);
    Ok(())
  }
}

#[tauri::command]
fn set_overlay_window_visible(app: tauri::AppHandle, visible: bool) {
  #[cfg(desktop)]
  {
    use tauri::Manager;
    if let Some(window) = app.get_webview_window(OVERLAY_WINDOW_LABEL) {
      if visible {
        let _ = window.show();
      } else {
        let _ = window.hide();
      }
    }
  }
  #[cfg(not(desktop))]
  {
    let _ = (app, visible);
  }
}

#[tauri::command]
fn set_overlay_click_through(app: tauri::AppHandle, click_through: bool) {
  #[cfg(desktop)]
  {
    use tauri::Manager;
    if let Some(window) = app.get_webview_window(OVERLAY_WINDOW_LABEL) {
      let _ = window.set_ignore_cursor_events(click_through);
    }
  }
  #[cfg(not(desktop))]
  {
    let _ = (app, click_through);
  }
}

#[tauri::command]
fn set_overlay_always_on_top(app: tauri::AppHandle, always_on_top: bool) {
  #[cfg(desktop)]
  {
    use tauri::Manager;
    if let Some(window) = app.get_webview_window(OVERLAY_WINDOW_LABEL) {
      let _ = window.set_always_on_top(always_on_top);
    }
  }
  #[cfg(not(desktop))]
  {
    let _ = (app, always_on_top);
  }
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct OverlayMonitorInfo {
  index: usize,
  name: String,
  x: i32,
  y: i32,
  width: u32,
  height: u32,
  scale_factor: f64,
  is_primary: bool,
}

#[tauri::command]
fn list_overlay_monitors(app: tauri::AppHandle) -> Vec<OverlayMonitorInfo> {
  #[cfg(desktop)]
  {
    let primary_position = app
      .primary_monitor()
      .ok()
      .flatten()
      .map(|monitor| *monitor.position());
    app
      .available_monitors()
      .unwrap_or_default()
      .iter()
      .enumerate()
      .map(|(index, monitor)| OverlayMonitorInfo {
        index,
        name: monitor
          .name()
          .map(|name| name.to_string())
          .unwrap_or_else(|| format!("Monitor {}", index + 1)),
        x: monitor.position().x,
        y: monitor.position().y,
        width: monitor.size().width,
        height: monitor.size().height,
        scale_factor: monitor.scale_factor(),
        is_primary: primary_position == Some(*monitor.position()),
      })
      .collect()
  }
  #[cfg(not(desktop))]
  {
    let _ = app;
    Vec::new()
  }
}

#[tauri::command]
fn set_overlay_monitor(app: tauri::AppHandle, index: usize) -> Result<bool, String> {
  #[cfg(desktop)]
  {
    use tauri::Manager;

    let monitors = app.available_monitors().map_err(|error| error.to_string())?;
    let Some(monitor) = monitors.get(index) else {
      return Ok(false);
    };
    let Some(window) = app.get_webview_window(OVERLAY_WINDOW_LABEL) else {
      return Ok(false);
    };
    let scale = monitor.scale_factor();
    let position = monitor.position().to_logical::<f64>(scale);
    let size = monitor.size().to_logical::<f64>(scale);
    window
      .set_position(tauri::Position::Logical(tauri::LogicalPosition::new(
        position.x,
        position.y,
      )))
      .map_err(|error| error.to_string())?;
    window
      .set_size(tauri::Size::Logical(tauri::LogicalSize::new(
        size.width,
        size.height,
      )))
      .map_err(|error| error.to_string())?;
    Ok(true)
  }
  #[cfg(not(desktop))]
  {
    let _ = (app, index);
    Ok(false)
  }
}

#[cfg(target_os = "windows")]
fn process_image_name(pid: u32) -> Option<String> {
  use windows::core::PWSTR;
  use windows::Win32::Foundation::CloseHandle;
  use windows::Win32::System::Threading::{
    OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32,
    PROCESS_QUERY_LIMITED_INFORMATION,
  };

  let handle = unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) }.ok()?;
  let mut buffer = [0u16; 1024];
  let mut size = buffer.len() as u32;
  let ok = unsafe {
    QueryFullProcessImageNameW(
      handle,
      PROCESS_NAME_WIN32,
      PWSTR(buffer.as_mut_ptr()),
      &mut size,
    )
  }
  .is_ok();
  let _ = unsafe { CloseHandle(handle) };
  if !ok {
    return None;
  }
  let path = String::from_utf16_lossy(&buffer[..size as usize]);
  path
    .rsplit('\\')
    .next()
    .map(|name| name.trim().to_string())
    .filter(|name| !name.is_empty())
}

#[cfg(target_os = "windows")]
fn running_process_names() -> Vec<String> {
  use windows::Win32::System::ProcessStatus::EnumProcesses;

  let mut pids = vec![0u32; 4096];
  let mut needed = 0u32;
  if unsafe { EnumProcesses(pids.as_mut_ptr(), (pids.len() * 4) as u32, &mut needed) }.is_err() {
    return Vec::new();
  }
  let count = (needed as usize / 4).min(pids.len());
  let mut names: Vec<String> = pids
    .into_iter()
    .take(count)
    .filter(|pid| *pid != 0)
    .filter_map(process_image_name)
    .collect();
  names.sort();
  names.dedup();
  names
}

#[cfg(target_os = "windows")]
struct GameWindowSearch {
  target: String,
  best: Option<(windows::Win32::Foundation::HWND, String, i64)>,
}

#[cfg(target_os = "windows")]
unsafe extern "system" fn enum_game_window(
  hwnd: windows::Win32::Foundation::HWND,
  lparam: windows::Win32::Foundation::LPARAM,
) -> windows::core::BOOL {
  use windows::core::BOOL;
  use windows::Win32::UI::WindowsAndMessaging::{
    GetWindowRect, GetWindowTextW, GetWindowThreadProcessId, IsWindowVisible,
  };

  let search = unsafe { &mut *(lparam.0 as *mut GameWindowSearch) };
  if !unsafe { IsWindowVisible(hwnd) }.as_bool() {
    return BOOL(1);
  }
  let mut pid = 0u32;
  unsafe { GetWindowThreadProcessId(hwnd, Some(&mut pid as *mut u32)) };
  if pid == 0 {
    return BOOL(1);
  }
  let Some(name) = process_image_name(pid) else {
    return BOOL(1);
  };
  let normalized = name.to_ascii_lowercase().replace(".exe", "");
  if normalized != search.target.replace(".exe", "") {
    return BOOL(1);
  }
  let mut rect = windows::Win32::Foundation::RECT::default();
  if unsafe { GetWindowRect(hwnd, &mut rect) }.is_err() {
    return BOOL(1);
  }
  let width = rect.right - rect.left;
  let height = rect.bottom - rect.top;
  if width < 64 || height < 64 {
    return BOOL(1);
  }
  let area = i64::from(width) * i64::from(height);
  if search
    .best
    .as_ref()
    .map(|(_, _, current)| area > *current)
    .unwrap_or(true)
  {
    let mut title_buffer = [0u16; 512];
    let title_len = unsafe { GetWindowTextW(hwnd, &mut title_buffer) };
    let title = String::from_utf16_lossy(&title_buffer[..title_len.max(0) as usize]);
    search.best = Some((hwnd, title, area));
  }
  BOOL(1)
}

#[cfg(target_os = "windows")]
fn find_game_window(process_name: &str) -> Option<(windows::Win32::Foundation::HWND, String)> {
  use windows::Win32::Foundation::LPARAM;
  use windows::Win32::UI::WindowsAndMessaging::EnumWindows;

  let mut search = GameWindowSearch {
    target: process_name.to_ascii_lowercase(),
    best: None,
  };
  unsafe {
    let _ = EnumWindows(
      Some(enum_game_window),
      LPARAM(&mut search as *mut GameWindowSearch as isize),
    );
  }
  search
    .best
    .map(|(hwnd, title, _)| (hwnd, title))
}

const MAX_CAPTURE_WIDTH: u32 = 480;
const JPEG_QUALITY: u8 = 60;

fn is_blank_frame(bgra: &[u8], width: u32, height: u32) -> bool {
  let total = (width as usize) * (height as usize);
  if total == 0 || bgra.len() < total * 4 {
    return true;
  }
  let step = (total / 512).max(1);
  let mut min = 255u8;
  let mut max = 0u8;
  for index in (0..total).step_by(step) {
    let offset = index * 4;
    for channel in 0..3 {
      let value = bgra[offset + channel];
      min = min.min(value);
      max = max.max(value);
    }
  }
  max.saturating_sub(min) <= 2
}

fn encode_scaled_jpeg(bgra: &[u8], width: u32, height: u32) -> Option<(u32, u32, String)> {
  use base64::Engine;

  if width == 0 || height == 0 {
    return None;
  }
  let target_width = width.min(MAX_CAPTURE_WIDTH).max(1);
  let target_height = ((u64::from(height) * u64::from(target_width)) / u64::from(width)).max(1) as u32;
  let mut rgb = Vec::with_capacity((target_width * target_height * 3) as usize);
  for y in 0..target_height {
    let source_y = (u64::from(y) * u64::from(height) / u64::from(target_height)) as u32;
    for x in 0..target_width {
      let source_x = (u64::from(x) * u64::from(width) / u64::from(target_width)) as u32;
      let index = ((source_y * width + source_x) * 4) as usize;
      rgb.push(bgra[index + 2]);
      rgb.push(bgra[index + 1]);
      rgb.push(bgra[index]);
    }
  }
  let mut output = Vec::new();
  jpeg_encoder::Encoder::new(&mut output, JPEG_QUALITY)
    .encode(
      &rgb,
      target_width as u16,
      target_height as u16,
      jpeg_encoder::ColorType::Rgb,
    )
    .ok()?;
  Some((
    target_width,
    target_height,
    base64::engine::general_purpose::STANDARD.encode(output),
  ))
}

#[cfg(target_os = "windows")]
fn capture_window_jpeg(
  hwnd: windows::Win32::Foundation::HWND,
) -> Option<(u32, u32, String)> {
  use windows::Win32::Foundation::RECT;
  use windows::Win32::Graphics::Gdi::{
    BitBlt, CreateCompatibleDC, CreateDIBSection, DeleteDC, DeleteObject, GetDC,
    ReleaseDC, SelectObject, BITMAPINFO, BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS,
    SRCCOPY,
  };
  use windows::Win32::UI::WindowsAndMessaging::GetWindowRect;

  let mut rect = RECT::default();
  if unsafe { GetWindowRect(hwnd, &mut rect) }.is_err() {
    return None;
  }
  let width = rect.right - rect.left;
  let height = rect.bottom - rect.top;
  if width <= 0 || height <= 0 {
    return None;
  }

  let screen_dc = unsafe { GetDC(None) };
  let memory_dc = unsafe { CreateCompatibleDC(Some(screen_dc)) };
  if memory_dc.is_invalid() {
    unsafe { ReleaseDC(None, screen_dc) };
    return None;
  }

  let info = BITMAPINFO {
    bmiHeader: BITMAPINFOHEADER {
      biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
      biWidth: width,
      biHeight: -height,
      biPlanes: 1,
      biBitCount: 32,
      biCompression: BI_RGB.0,
      ..Default::default()
    },
    ..Default::default()
  };
  let mut bits: *mut core::ffi::c_void = std::ptr::null_mut();
  let bitmap = match unsafe {
    CreateDIBSection(Some(memory_dc), &info, DIB_RGB_COLORS, &mut bits, None, 0)
  } {
    Ok(bitmap) => bitmap,
    Err(_) => {
      unsafe {
        let _ = DeleteDC(memory_dc);
        ReleaseDC(None, screen_dc);
      }
      return None;
    }
  };
  let previous = unsafe { SelectObject(memory_dc, bitmap.into()) };
  let copied = unsafe {
    BitBlt(
      memory_dc,
      0,
      0,
      width,
      height,
      Some(screen_dc),
      rect.left,
      rect.top,
      SRCCOPY,
    )
  }
  .is_ok();

  let result = if copied && !bits.is_null() {
    let pixels = unsafe {
      std::slice::from_raw_parts(bits as *const u8, (width * height * 4) as usize)
    };
    if is_blank_frame(pixels, width as u32, height as u32) {
      None
    } else {
      encode_scaled_jpeg(pixels, width as u32, height as u32)
    }
  } else {
    None
  };

  unsafe {
    SelectObject(memory_dc, previous);
    let _ = DeleteObject(bitmap.into());
    let _ = DeleteDC(memory_dc);
    ReleaseDC(None, screen_dc);
  }
  result
}

#[cfg(target_os = "windows")]
unsafe extern "system" fn enum_child_window(
  hwnd: windows::Win32::Foundation::HWND,
  lparam: windows::Win32::Foundation::LPARAM,
) -> windows::core::BOOL {
  use windows::Win32::UI::WindowsAndMessaging::{GetWindowRect, IsWindowVisible};

  let children = unsafe { &mut *(lparam.0 as *mut Vec<windows::Win32::Foundation::HWND>) };
  if !unsafe { IsWindowVisible(hwnd) }.as_bool() {
    return windows::core::BOOL(1);
  }
  let mut rect = windows::Win32::Foundation::RECT::default();
  if unsafe { GetWindowRect(hwnd, &mut rect) }.is_ok()
    && rect.right > rect.left
    && rect.bottom > rect.top
  {
    children.push(hwnd);
  }
  windows::core::BOOL(1)
}

#[cfg(target_os = "windows")]
fn capture_game_window(
  hwnd: windows::Win32::Foundation::HWND,
) -> Option<(u32, u32, String)> {
  use windows::Win32::Foundation::{HWND, LPARAM, RECT};
  use windows::Win32::UI::WindowsAndMessaging::{EnumChildWindows, GetWindowRect};

  if let Some(result) = capture_window_jpeg(hwnd) {
    return Some(result);
  }
  let mut children: Vec<HWND> = Vec::new();
  unsafe {
    let _ = EnumChildWindows(
      Some(hwnd),
      Some(enum_child_window),
      LPARAM(&mut children as *mut Vec<HWND> as isize),
    );
  }
  children.sort_by_key(|child| {
    let mut rect = RECT::default();
    let area = if unsafe { GetWindowRect(*child, &mut rect) }.is_ok() {
      i64::from(rect.right - rect.left) * i64::from(rect.bottom - rect.top)
    } else {
      0
    };
    -area
  });
  children.into_iter().find_map(capture_window_jpeg)
}

#[cfg(target_os = "windows")]
#[derive(Clone)]
struct GameCaptureShared {
  latest: std::sync::Arc<std::sync::Mutex<Option<(Vec<u8>, u32, u32)>>>,
  closed: std::sync::Arc<std::sync::atomic::AtomicBool>,
  record_request: std::sync::Arc<std::sync::Mutex<Option<String>>>,
  record_stop: std::sync::Arc<std::sync::atomic::AtomicBool>,
  record_last_path: std::sync::Arc<std::sync::Mutex<Option<String>>>,
}

#[cfg(target_os = "windows")]
struct GameCaptureHandler {
  shared: GameCaptureShared,
  encoder: Option<windows_capture::encoder::VideoEncoder>,
}

#[cfg(target_os = "windows")]
impl windows_capture::capture::GraphicsCaptureApiHandler for GameCaptureHandler {
  type Flags = GameCaptureShared;
  type Error = Box<dyn std::error::Error + Send + Sync>;

  fn new(context: windows_capture::capture::Context<Self::Flags>) -> Result<Self, Self::Error> {
    Ok(Self {
      shared: context.flags,
      encoder: None,
    })
  }

  fn on_frame_arrived(
    &mut self,
    frame: &mut windows_capture::frame::Frame,
    _control: windows_capture::graphics_capture_api::InternalCaptureControl,
  ) -> Result<(), Self::Error> {
    use std::sync::atomic::Ordering;
    use windows_capture::encoder::{
      AudioSettingsBuilder, ContainerSettingsBuilder, VideoEncoder, VideoSettingsBuilder,
      VideoSettingsSubType,
    };

    if self.shared.record_stop.load(Ordering::Relaxed) {
      if let Some(encoder) = self.encoder.take() {
        let _ = encoder.finish();
      }
    } else if self.encoder.is_none() {
      let requested = self
        .shared
        .record_request
        .lock()
        .ok()
        .and_then(|mut value| value.take());
      if let Some(path) = requested {
        let video_settings = VideoSettingsBuilder::new(frame.width(), frame.height())
          .frame_rate(60)
          .bitrate(12_000_000)
          .sub_type(VideoSettingsSubType::H264);
        if let Ok(encoder) = VideoEncoder::new(
          video_settings,
          AudioSettingsBuilder::default().disabled(true),
          ContainerSettingsBuilder::default(),
          &path,
        ) {
          self.encoder = Some(encoder);
        }
      }
    }

    if let Some(encoder) = self.encoder.as_mut() {
      let _ = encoder.send_frame(frame);
    }

    let width = frame.width();
    let height = frame.height();
    let mut buffer = Vec::new();
    let frame_buffer = frame.buffer()?;
    let data = frame_buffer.as_nopadding_buffer(&mut buffer).to_vec();
    if let Ok(mut latest) = self.shared.latest.lock() {
      *latest = Some((data, width, height));
    }
    Ok(())
  }

  fn on_closed(&mut self) -> Result<(), Self::Error> {
    if let Some(encoder) = self.encoder.take() {
      let _ = encoder.finish();
    }
    self
      .shared
      .closed
      .store(true, std::sync::atomic::Ordering::Relaxed);
    Ok(())
  }
}

#[cfg(target_os = "windows")]
impl Drop for GameCaptureHandler {
  fn drop(&mut self) {
    if let Some(encoder) = self.encoder.take() {
      let _ = encoder.finish();
    }
  }
}

#[cfg(target_os = "windows")]
struct GameCaptureSession {
  process: String,
  shared: GameCaptureShared,
  control: windows_capture::capture::CaptureControl<
    GameCaptureHandler,
    Box<dyn std::error::Error + Send + Sync>,
  >,
}

#[cfg(target_os = "windows")]
#[derive(Default)]
struct GameCaptureState {
  session: std::sync::Mutex<Option<GameCaptureSession>>,
}

#[cfg(target_os = "windows")]
fn create_capture_shared() -> GameCaptureShared {
  use std::sync::{Arc, Mutex};

  GameCaptureShared {
    latest: Arc::new(Mutex::new(None)),
    closed: Arc::new(std::sync::atomic::AtomicBool::new(false)),
    record_request: Arc::new(Mutex::new(None)),
    record_stop: Arc::new(std::sync::atomic::AtomicBool::new(false)),
    record_last_path: Arc::new(Mutex::new(None)),
  }
}

#[cfg(target_os = "windows")]
fn start_capture_control(
  hwnd: windows::Win32::Foundation::HWND,
  shared: GameCaptureShared,
) -> Option<
  windows_capture::capture::CaptureControl<
    GameCaptureHandler,
    Box<dyn std::error::Error + Send + Sync>,
  >,
> {
  use windows_capture::capture::GraphicsCaptureApiHandler;
  use windows_capture::settings::{
    ColorFormat, CursorCaptureSettings, DirtyRegionSettings, DrawBorderSettings,
    MinimumUpdateIntervalSettings, SecondaryWindowSettings, Settings,
  };
  use windows_capture::window::Window;

  let settings = Settings::new(
    Window::from_raw_hwnd(hwnd.0),
    CursorCaptureSettings::WithoutCursor,
    DrawBorderSettings::WithoutBorder,
    SecondaryWindowSettings::Default,
    MinimumUpdateIntervalSettings::Default,
    DirtyRegionSettings::Default,
    ColorFormat::Bgra8,
    shared,
  );
  GameCaptureHandler::start_free_threaded(settings).ok()
}

#[cfg(target_os = "windows")]
fn ensure_capture_session(
  app: &tauri::AppHandle,
  process_name: &str,
  hwnd: windows::Win32::Foundation::HWND,
) -> Option<GameCaptureShared> {
  use std::sync::atomic::Ordering;
  use tauri::Manager;

  let state = app.state::<GameCaptureState>();
  let mut session = state.session.lock().ok()?;
  let needs_restart = session
    .as_ref()
    .map(|current| {
      current.process != process_name || current.shared.closed.load(Ordering::Relaxed)
    })
    .unwrap_or(true);

  if needs_restart {
    if let Some(previous) = session.take() {
      let _ = previous.control.stop();
    }
    let shared = create_capture_shared();
    let control = start_capture_control(hwnd, shared.clone())?;
    *session = Some(GameCaptureSession {
      process: process_name.to_string(),
      shared: shared.clone(),
      control,
    });
  }

  let shared = session.as_ref()?.shared.clone();
  drop(session);
  Some(shared)
}

#[cfg(target_os = "windows")]
fn restart_capture_session(
  app: &tauri::AppHandle,
  process_name: &str,
  hwnd: windows::Win32::Foundation::HWND,
  record_path: Option<String>,
) -> Option<GameCaptureShared> {
  use std::sync::atomic::Ordering;
  use tauri::Manager;

  let state = app.state::<GameCaptureState>();
  let mut session = state.session.lock().ok()?;
  let shared = match session.take() {
    Some(previous) => {
      let shared = previous.shared.clone();
      let _ = previous.control.stop();
      shared
    }
    None => create_capture_shared(),
  };
  if let Some(path) = record_path {
    if let Ok(mut request) = shared.record_request.lock() {
      *request = Some(path);
    }
    shared.record_stop.store(false, Ordering::Relaxed);
  }
  let control = start_capture_control(hwnd, shared.clone())?;
  *session = Some(GameCaptureSession {
    process: process_name.to_string(),
    shared: shared.clone(),
    control,
  });
  Some(shared)
}

#[cfg(target_os = "windows")]
fn take_wgc_frame(
  app: &tauri::AppHandle,
  process_name: &str,
  hwnd: windows::Win32::Foundation::HWND,
) -> Option<(Vec<u8>, u32, u32)> {
  let shared = ensure_capture_session(app, process_name, hwnd)?;
  shared.latest.lock().ok()?.take()
}

#[tauri::command]
fn capture_game_window_frame(
  app: tauri::AppHandle,
  process_name: String,
) -> Result<GameCaptureFrame, String> {
  #[cfg(target_os = "windows")]
  {
    let (hwnd, window_title) =
      find_game_window(&process_name).ok_or_else(|| "Game window not found".to_string())?;

    if let Some((data, width, height)) = take_wgc_frame(&app, &process_name, hwnd) {
      if let Some((out_width, out_height, jpeg_base64)) =
        encode_scaled_jpeg(&data, width, height)
      {
        return Ok(GameCaptureFrame {
          width: out_width,
          height: out_height,
          jpeg_base64,
          window_title,
          process_name,
          source: "wgc".to_string(),
        });
      }
    }

    let (width, height, jpeg_base64) =
      capture_game_window(hwnd).ok_or_else(|| "Failed to capture game window".to_string())?;
    Ok(GameCaptureFrame {
      width,
      height,
      jpeg_base64,
      window_title,
      process_name,
      source: "bitblt".to_string(),
    })
  }
  #[cfg(not(target_os = "windows"))]
  {
    let _ = (app, process_name);
    Err("unsupported".to_string())
  }
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct GameCaptureFrame {
  width: u32,
  height: u32,
  jpeg_base64: String,
  window_title: String,
  process_name: String,
  source: String,
}

#[tauri::command]
fn start_game_recording(app: tauri::AppHandle, process_name: String) -> Result<String, String> {
  #[cfg(target_os = "windows")]
  {
    use tauri::Manager;

    let (hwnd, _) =
      find_game_window(&process_name).ok_or_else(|| "Game window not found".to_string())?;
    let directory = app
      .path()
      .video_dir()
      .map_err(|error| error.to_string())?
      .join("Anticeil Overlay");
    std::fs::create_dir_all(&directory).map_err(|error| error.to_string())?;
    let timestamp = std::time::SystemTime::now()
      .duration_since(std::time::UNIX_EPOCH)
      .map(|value| value.as_millis())
      .unwrap_or_default();
    let path = directory
      .join(format!("game-rec-{timestamp}.mp4"))
      .to_string_lossy()
      .to_string();
    let shared = restart_capture_session(&app, &process_name, hwnd, Some(path.clone()))
      .ok_or_else(|| "Capture session unavailable".to_string())?;
    if let Ok(mut last) = shared.record_last_path.lock() {
      *last = Some(path.clone());
    }
    Ok(path)
  }
  #[cfg(not(target_os = "windows"))]
  {
    let _ = (app, process_name);
    Err("unsupported".to_string())
  }
}

#[tauri::command]
fn stop_game_recording(app: tauri::AppHandle) -> Result<Option<String>, String> {
  #[cfg(target_os = "windows")]
  {
    use std::sync::atomic::Ordering;
    use tauri::Manager;

    let state = app.state::<GameCaptureState>();
    let mut session = state
      .session
      .lock()
      .map_err(|_| "Capture state unavailable".to_string())?;
    let Some(active_session) = session.take() else {
      return Ok(None);
    };
    active_session
      .shared
      .record_stop
      .store(true, Ordering::Relaxed);
    let path = active_session
      .shared
      .record_last_path
      .lock()
      .ok()
      .and_then(|value| value.clone());
    let _ = active_session.control.stop();
    Ok(path)
  }
  #[cfg(not(target_os = "windows"))]
  {
    let _ = app;
    Ok(None)
  }
}

#[tauri::command]
fn list_running_processes() -> Vec<String> {
  #[cfg(target_os = "windows")]
  {
    running_process_names()
  }
  #[cfg(not(target_os = "windows"))]
  {
    Vec::new()
  }
}

const MAX_RECORDING_BYTES: u64 = 5 * 1024 * 1024 * 1024;
const MAX_RECORDING_AGE_MS: u64 = 30 * 24 * 60 * 60 * 1000;

struct RecordingFileInfo {
  path: String,
  size: u64,
  modified_ms: u64,
}

fn recording_cleanup_candidates(
  files: &[RecordingFileInfo],
  active_path: Option<&str>,
  max_bytes: u64,
  max_age_ms: u64,
  now_ms: u64,
) -> Vec<String> {
  let mut sorted: Vec<&RecordingFileInfo> = files
    .iter()
    .filter(|file| Some(file.path.as_str()) != active_path)
    .collect();
  sorted.sort_by_key(|file| file.modified_ms);

  let mut total: u64 = sorted.iter().map(|file| file.size).sum();
  let mut doomed = Vec::new();
  for file in sorted {
    let too_old = now_ms.saturating_sub(file.modified_ms) > max_age_ms;
    if too_old || total > max_bytes {
      doomed.push(file.path.clone());
      total = total.saturating_sub(file.size);
    }
  }
  doomed
}

fn enforce_recording_storage_limits(directory: &std::path::Path, active_path: &std::path::Path) {
  let Ok(entries) = std::fs::read_dir(directory) else {
    return;
  };
  let now_ms = std::time::SystemTime::now()
    .duration_since(std::time::UNIX_EPOCH)
    .map(|value| value.as_millis() as u64)
    .unwrap_or_default();
  let active = active_path.to_string_lossy().to_string();
  let files = entries
    .filter_map(|entry| entry.ok())
    .filter_map(|entry| {
      let path = entry.path();
      if path.extension().and_then(|value| value.to_str()) != Some("webm") {
        return None;
      }
      let metadata = entry.metadata().ok()?;
      let modified_ms = metadata
        .modified()
        .ok()?
        .duration_since(std::time::UNIX_EPOCH)
        .ok()?
        .as_millis() as u64;
      Some(RecordingFileInfo {
        path: path.to_string_lossy().to_string(),
        size: metadata.len(),
        modified_ms,
      })
    })
    .collect::<Vec<_>>();

  for path in recording_cleanup_candidates(
    &files,
    Some(active.as_str()),
    MAX_RECORDING_BYTES,
    MAX_RECORDING_AGE_MS,
    now_ms,
  ) {
    let _ = std::fs::remove_file(path);
  }
}

fn sanitize_recording_file_name(file_name: &str) -> String {
  let cleaned = file_name
    .chars()
    .filter(|character| character.is_ascii_alphanumeric() || matches!(character, '-' | '_' | '.'))
    .collect::<String>();
  if cleaned.ends_with(".webm") && cleaned.len() > 5 {
    cleaned
  } else {
    format!(
      "overlay-rec-{}.webm",
      std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|value| value.as_millis())
        .unwrap_or_default()
    )
  }
}

#[tauri::command]
fn append_overlay_recording_chunk(
  app: tauri::AppHandle,
  file_name: String,
  base64_chunk: String,
) -> Result<String, String> {
  #[cfg(desktop)]
  {
    use base64::Engine;
    use std::io::Write;
    use tauri::Manager;

    let directory = app
      .path()
      .video_dir()
      .map_err(|error| error.to_string())?
      .join("Anticeil Overlay");
    std::fs::create_dir_all(&directory).map_err(|error| error.to_string())?;
    let path = directory.join(sanitize_recording_file_name(&file_name));
    let bytes = base64::engine::general_purpose::STANDARD
      .decode(base64_chunk)
      .map_err(|error| error.to_string())?;
    let mut file = std::fs::OpenOptions::new()
      .create(true)
      .append(true)
      .open(&path)
      .map_err(|error| error.to_string())?;
    file.write_all(&bytes).map_err(|error| error.to_string())?;
    drop(file);
    enforce_recording_storage_limits(&directory, &path);
    Ok(path.to_string_lossy().to_string())
  }
  #[cfg(not(desktop))]
  {
    let _ = (app, file_name, base64_chunk);
    Err("unsupported".to_string())
  }
}

#[tauri::command]
fn minimize_window(window: tauri::WebviewWindow) {
  let _ = window.minimize();
}

#[tauri::command]
fn toggle_maximize_window(window: tauri::WebviewWindow) {
  if window.is_maximized().unwrap_or(false) {
    let _ = window.unmaximize();
  } else {
    let _ = window.maximize();
  }
}

#[tauri::command]
fn close_window(window: tauri::WebviewWindow) {
  let _ = window.close();
}

#[tauri::command]
fn start_drag_window(window: tauri::WebviewWindow) {
  let _ = window.start_dragging();
}

#[tauri::command]
fn set_always_on_top(window: tauri::WebviewWindow, always_on_top: bool) -> Result<(), String> {
  window.set_always_on_top(always_on_top).map_err(|e| e.to_string())
}

#[tauri::command]
fn is_autostart_enabled(app: tauri::AppHandle) -> bool {
  #[cfg(desktop)]
  {
    use tauri_plugin_autostart::ManagerExt;
    return app.autolaunch().is_enabled().unwrap_or(false);
  }
  #[cfg(not(desktop))]
  {
    let _ = app;
    false
  }
}

#[tauri::command]
fn set_autostart_enabled(app: tauri::AppHandle, enabled: bool) -> Result<(), String> {
  #[cfg(desktop)]
  {
    use tauri_plugin_autostart::ManagerExt;
    let manager = app.autolaunch();
    if enabled {
      manager.enable().map_err(|e| e.to_string())?;
    } else {
      manager.disable().map_err(|e| e.to_string())?;
    }
  }
  #[cfg(not(desktop))]
  let _ = (app, enabled);
  Ok(())
}

#[tauri::command]
fn show_native_notification(
  app: tauri::AppHandle,
  title: String,
  body: String,
) -> Result<(), String> {
  use tauri_plugin_notification::NotificationExt;
  app
    .notification()
    .builder()
    .title(title)
    .body(body)
    .show()
    .map_err(|e| e.to_string())
}

fn studio_command_spec(
  command: &str,
  params: &serde_json::Value,
) -> Result<(String, Vec<String>), String> {
  let text = |key: &str| -> Result<String, String> {
    params
      .get(key)
      .and_then(|value| value.as_str())
      .map(|value| value.trim().to_string())
      .filter(|value| !value.is_empty())
      .ok_or_else(|| format!("missing param: {key}"))
  };
  let number = |key: &str| -> Result<f64, String> {
    params
      .get(key)
      .and_then(|value| value.as_f64())
      .ok_or_else(|| format!("missing param: {key}"))
  };

  match command {
    "ffmpeg.cut" => {
      let input = text("input")?;
      let output = text("output")?;
      let start = number("start")?;
      let duration = number("duration")?;
      Ok((
        "ffmpeg".to_string(),
        vec![
          "-y".to_string(),
          "-ss".to_string(),
          start.to_string(),
          "-t".to_string(),
          duration.to_string(),
          "-i".to_string(),
          input,
          "-c:v".to_string(),
          "libx264".to_string(),
          "-preset".to_string(),
          "veryfast".to_string(),
          "-c:a".to_string(),
          "aac".to_string(),
          output,
        ],
      ))
    }
    "blender.render" => {
      let scene = text("sceneFile")?;
      let output = text("outputDir")?;
      Ok((
        "blender".to_string(),
        vec![
          "--background".to_string(),
          scene,
          "--render-output".to_string(),
          output,
          "--render-animation".to_string(),
        ],
      ))
    }
    other => Err(format!("unsupported studio command: {other}")),
  }
}

#[tauri::command]
fn run_studio_step(command: String, params: serde_json::Value) -> Result<serde_json::Value, String> {
  let (binary, args) = studio_command_spec(&command, &params)?;
  let output = std::process::Command::new(&binary)
    .args(&args)
    .output()
    .map_err(|error| format!("failed to start {binary}: {error}"))?;

  let stdout = String::from_utf8_lossy(&output.stdout).to_string();
  let stderr = String::from_utf8_lossy(&output.stderr).to_string();

  if !output.status.success() {
    let tail: String = stderr
      .chars()
      .rev()
      .take(800)
      .collect::<Vec<_>>()
      .into_iter()
      .rev()
      .collect();
    return Err(format!("{binary} failed: {tail}"));
  }

  Ok(serde_json::json!({
    "command": command,
    "exitCode": output.status.code(),
    "stdout": stdout.chars().take(2000).collect::<String>(),
    "stderr": stderr.chars().take(2000).collect::<String>(),
  }))
}

const INIT_SCRIPT: &str = r#"
(function() {
  function injectStyles() {
    if (document.getElementById('anticeil-titlebar-styles')) return;
    const style = document.createElement('style');
    style.id = 'anticeil-titlebar-styles';
    style.textContent = `
      header[role="banner"] {
        -webkit-app-region: drag !important;
        user-select: none !important;
      }
      header[role="banner"] button,
      header[role="banner"] a,
      header[role="banner"] input,
      .no-drag,
      #anticeil-titlebar-controls,
      #anticeil-titlebar-controls *,
      .anticeil-desktop-window-controls,
      .anticeil-desktop-window-controls * {
        -webkit-app-region: no-drag !important;
        pointer-events: auto !important;
      }
      .anticeil-win-btn {
        width: 32px;
        height: 28px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: transparent;
        border: none;
        color: #949ba4;
        cursor: pointer;
        transition: background-color 0.15s, color 0.15s;
        padding: 0;
        outline: none;
        -webkit-app-region: no-drag !important;
        pointer-events: auto !important;
      }
      .anticeil-win-btn svg {
        pointer-events: none !important;
      }
      .anticeil-win-btn:hover {
        background-color: rgba(255, 255, 255, 0.1);
        color: #ffffff;
      }
      .anticeil-win-close:hover {
        background-color: #e81123 !important;
        color: #ffffff !important;
      }
    `;
    if (document.head) {
      document.head.appendChild(style);
    }
  }

  async function invokeAction(action) {
    // 1. Try @tauri-apps/api/window if available
    try {
      if (window.__TAURI__ && window.__TAURI__.window && window.__TAURI__.window.getCurrentWindow) {
        const win = window.__TAURI__.window.getCurrentWindow();
        if (action === 'minimize') return await win.minimize();
        if (action === 'toggle_maximize') return await win.toggleMaximize();
        if (action === 'close') return await win.close();
        if (action === 'start_dragging') return await win.startDragging();
      }
    } catch (_) {}

    // 2. Try direct plugin:window IPC
    try {
      const invoke = (window.__TAURI_INTERNALS__ && window.__TAURI_INTERNALS__.invoke) ||
                     (window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.invoke);
      if (invoke) {
        if (action === 'minimize') return await invoke('plugin:window|minimize', { label: 'main' });
        if (action === 'toggle_maximize') return await invoke('plugin:window|toggle_maximize', { label: 'main' });
        if (action === 'close') return await invoke('plugin:window|close', { label: 'main' });
        if (action === 'start_dragging') return await invoke('plugin:window|start_dragging', { label: 'main' });
      }
    } catch (_) {}

    // 3. Fallback to custom rust commands
    try {
      const invoke = (window.__TAURI_INTERNALS__ && window.__TAURI_INTERNALS__.invoke) ||
                     (window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.invoke);
      if (invoke) {
        if (action === 'minimize') return await invoke('minimize_window');
        if (action === 'toggle_maximize') return await invoke('toggle_maximize_window');
        if (action === 'close') return await invoke('close_window');
        if (action === 'start_dragging') return await invoke('start_drag_window');
      }
    } catch (_) {}
  }

  window.__anticeil_window_action = invokeAction;

  function initHeaderDrag() {
    injectStyles();
    const header = document.querySelector('header[role="banner"]');
    if (!header || header.hasAttribute('data-anticeil-drag-init')) return;
    header.setAttribute('data-anticeil-drag-init', 'true');
    header.setAttribute('data-tauri-drag-region', '');

    header.addEventListener('mousedown', (e) => {
      if (e.target.closest('button, a, input, select, .no-drag, .anticeil-desktop-window-controls')) return;
      if (e.detail === 2) {
        invokeAction('toggle_maximize');
      } else if (e.button === 0) {
        invokeAction('start_dragging');
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHeaderDrag);
  } else {
    initHeaderDrag();
  }
  setInterval(initHeaderDrag, 500);
})();
"#;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let builder = tauri::Builder::default()
    .plugin(tauri_plugin_notification::init())
    .invoke_handler(tauri::generate_handler![
      minimize_window,
      toggle_maximize_window,
      close_window,
      start_drag_window,
      set_always_on_top,
      set_overlay_shortcut,
      show_overlay_window,
      set_overlay_window_visible,
      set_overlay_click_through,
      set_overlay_regions,
      set_overlay_always_on_top,
      list_running_processes,
      append_overlay_recording_chunk,
      capture_game_window_frame,
      list_overlay_monitors,
      set_overlay_monitor,
      start_game_recording,
      stop_game_recording,
      is_autostart_enabled,
      set_autostart_enabled,
      show_native_notification,
      run_studio_step,
      copilot_bridge::get_device_hardware_hash,
      copilot_bridge::set_stealth_mode,
      copilot_bridge::list_audio_devices,
      copilot_bridge::start_system_loopback,
      copilot_bridge::stop_system_loopback,
      copilot_bridge::route_tts_to_virtual_mic,
      copilot_bridge::stop_virtual_mic,
      copilot_bridge::set_physical_mic_muted,
      copilot_bridge::byok_http_request,
      chrome_browser::chrome_browser_connect,
      chrome_browser::chrome_browser_disconnect,
      chrome_browser::chrome_browser_set_paused,
      chrome_browser::chrome_browser_action
    ])
    .setup(|app| {
      #[cfg(desktop)]
      {
        use tauri::Manager;
        use tauri_plugin_autostart::ManagerExt;

        app.handle().plugin(tauri_plugin_autostart::init(
          tauri_plugin_autostart::MacosLauncher::LaunchAgent,
          Some(vec!["--minimized"]),
        ))?;

        // Enable OS autostart by default on first desktop launch (like Discord / WhatsApp)
        if let Ok(config_dir) = app.path().app_config_dir() {
          let _ = std::fs::create_dir_all(&config_dir);
          let marker = config_dir.join(".autostart_initialized");
          if !marker.exists() {
            let _ = app.autolaunch().enable();
            let _ = std::fs::write(&marker, b"1");
          }
        }
      }

      let window_config = app.config().app.windows[0].clone();
      let window = tauri::WebviewWindowBuilder::from_config(app.handle(), &window_config)?
        .decorations(false)
        .shadow(true)
        .min_inner_size(360.0, 640.0)
        .initialization_script(INIT_SCRIPT)
        .build()?;
      let _ = window.set_decorations(false);
      let _ = window.set_min_size(Some(tauri::LogicalSize::new(360.0, 640.0)));
      if std::env::args().any(|arg| arg == "--minimized") {
        let _ = window.minimize();
      }
      let _ = window.navigate("https://anticeil.com/chat".parse().unwrap());

      #[cfg(desktop)]
      {
        use tauri::Manager;

        app.manage(OverlayShortcutState::default());
        #[cfg(target_os = "windows")]
        app.manage(GameCaptureState::default());
        let handle = app.handle().clone();
        let exit_handle = handle.clone();
        window.on_window_event(move |event| match event {
          tauri::WindowEvent::Focused(_) => {
            apply_overlay_shortcut(&handle, !any_app_window_focused(&handle))
          }
          tauri::WindowEvent::Destroyed => exit_handle.exit(0),
          _ => {}
        });

        let monitor = app.primary_monitor()?.or_else(|| {
          app
            .available_monitors()
            .ok()
            .and_then(|list| list.into_iter().next())
        });
        let (overlay_x, overlay_y, overlay_width, overlay_height) = match monitor {
          Some(monitor) => {
            let scale = monitor.scale_factor();
            let position = monitor.position().to_logical::<f64>(scale);
            let size = monitor.size().to_logical::<f64>(scale);
            (position.x, position.y, size.width, size.height)
          }
          None => (0.0, 0.0, 1280.0, 720.0),
        };
        let overlay = tauri::WebviewWindowBuilder::new(
          app.handle(),
          OVERLAY_WINDOW_LABEL,
          tauri::WebviewUrl::External("about:blank".parse().unwrap()),
        )
        .title("Anticeil Overlay")
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .focused(false)
        .visible(false)
        .position(overlay_x, overlay_y)
        .inner_size(overlay_width, overlay_height)
        .build()?;
        let _ = overlay.set_ignore_cursor_events(true);

        #[cfg(target_os = "windows")]
        {
          let region_state = std::sync::Arc::new(OverlayRegionState::default());
          app.manage(region_state.clone());
          start_overlay_region_poller(overlay.clone(), region_state);
        }

        let overlay_for_close = overlay.clone();
        let shortcut_handle = app.handle().clone();
        overlay.on_window_event(move |event| match event {
          tauri::WindowEvent::CloseRequested { api, .. } => {
            api.prevent_close();
            let _ = overlay_for_close.hide();
          }
          tauri::WindowEvent::Focused(_) => apply_overlay_shortcut(
            &shortcut_handle,
            !any_app_window_focused(&shortcut_handle),
          ),
          _ => {}
        });
      }

      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    });

  #[cfg(desktop)]
  let builder = builder.plugin(
    tauri_plugin_global_shortcut::Builder::new()
      .with_handler(|app, _shortcut, event| {
        if event.state() == tauri_plugin_global_shortcut::ShortcutState::Pressed {
          let _ = app.emit(OVERLAY_HOTKEY_EVENT, ());
        }
      })
      .build(),
  );

  let app = builder
    .build(tauri::generate_context!())
    .expect("error while building tauri application");

  app.run(|_, event| {
    if let tauri::RunEvent::Exit = event {
      copilot_bridge::set_physical_mic_muted(false);
    }
  });
}

#[cfg(test)]
mod tests {
  use super::{
    encode_scaled_jpeg, is_blank_frame, recording_cleanup_candidates,
    sanitize_recording_file_name, studio_command_spec, RecordingFileInfo,
  };

  #[test]
  fn detects_uniform_frames_as_blank() {
    let uniform = vec![255u8; 4 * 4 * 4];
    assert!(is_blank_frame(&uniform, 4, 4));
  }

  #[test]
  fn keeps_frames_with_content() {
    let mut varied = vec![0u8; 4 * 4 * 4];
    varied[0] = 200;
    assert!(!is_blank_frame(&varied, 4, 4));
  }

  #[test]
  fn scales_capture_to_the_max_width() {
    let width = 960u32;
    let height = 540u32;
    let bgra = vec![0u8; (width * height * 4) as usize];

    let (out_width, out_height, encoded) =
      encode_scaled_jpeg(&bgra, width, height).expect("encoded frame");

    assert_eq!(out_width, 480);
    assert_eq!(out_height, 270);
    assert!(!encoded.is_empty());
  }

  #[test]
  fn keeps_small_captures_at_their_size() {
    let bgra = vec![0u8; 4 * 2 * 4];

    let (out_width, out_height, _) =
      encode_scaled_jpeg(&bgra, 4, 2).expect("encoded frame");

    assert_eq!(out_width, 4);
    assert_eq!(out_height, 2);
  }

  const DAY_MS: u64 = 24 * 60 * 60 * 1000;

  fn file(path: &str, size: u64, modified_ms: u64) -> RecordingFileInfo {
    RecordingFileInfo {
      path: path.to_string(),
      size,
      modified_ms,
    }
  }

  #[test]
  fn keeps_recent_small_recordings() {
    let now = 100 * DAY_MS;
    let files = vec![file("a.webm", 10, now - DAY_MS), file("b.webm", 10, now - 2 * DAY_MS)];

    let doomed = recording_cleanup_candidates(&files, None, 1000, 30 * DAY_MS, now);

    assert!(doomed.is_empty());
  }

  #[test]
  fn deletes_recordings_older_than_the_age_limit() {
    let now = 100 * DAY_MS;
    let files = vec![
      file("old.webm", 10, now - 40 * DAY_MS),
      file("fresh.webm", 10, now - DAY_MS),
    ];

    let doomed = recording_cleanup_candidates(&files, None, 1000, 30 * DAY_MS, now);

    assert_eq!(doomed, vec!["old.webm".to_string()]);
  }

  #[test]
  fn deletes_oldest_files_when_over_the_size_limit() {
    let now = 100 * DAY_MS;
    let files = vec![
      file("newest.webm", 40, now - DAY_MS),
      file("oldest.webm", 40, now - 3 * DAY_MS),
      file("middle.webm", 40, now - 2 * DAY_MS),
    ];

    let doomed = recording_cleanup_candidates(&files, None, 80, 30 * DAY_MS, now);

    assert_eq!(doomed, vec!["oldest.webm".to_string()]);
  }

  #[test]
  fn never_deletes_the_active_recording() {
    let now = 100 * DAY_MS;
    let files = vec![
      file("active.webm", 500, now - 50 * DAY_MS),
      file("other.webm", 10, now - DAY_MS),
    ];

    let doomed =
      recording_cleanup_candidates(&files, Some("active.webm"), 20, 30 * DAY_MS, now);

    assert!(!doomed.contains(&"active.webm".to_string()));
  }

  #[test]
  fn keeps_a_plain_webm_name() {
    assert_eq!(
      sanitize_recording_file_name("overlay-rec-1.webm"),
      "overlay-rec-1.webm"
    );
  }

  #[test]
  fn strips_path_segments() {
    let name = sanitize_recording_file_name("..\\..\\evil.webm");
    assert!(!name.contains('\\'));
    assert!(!name.contains('/'));
    assert!(name.ends_with(".webm"));
  }

  #[test]
  fn falls_back_when_extension_is_missing() {
    let name = sanitize_recording_file_name("recording");
    assert!(name.starts_with("overlay-rec-"));
    assert!(name.ends_with(".webm"));
  }

  #[test]
  fn builds_allowlisted_ffmpeg_cut_command() {
    let (binary, args) = studio_command_spec(
      "ffmpeg.cut",
      &serde_json::json!({
        "input": "in.mp4", "output": "out.mp4", "start": 1.5, "duration": 2.0
      }),
    )
    .expect("spec");

    assert_eq!(binary, "ffmpeg");
    assert_eq!(args.first().map(String::as_str), Some("-y"));
    assert!(args.contains(&"in.mp4".to_string()));
    assert!(args.contains(&"out.mp4".to_string()));
  }

  #[test]
  fn rejects_unknown_studio_commands() {
    assert!(studio_command_spec("shell.exec", &serde_json::json!({})).is_err());
  }

  #[test]
  fn rejects_studio_commands_with_missing_params() {
    assert!(
      studio_command_spec("ffmpeg.cut", &serde_json::json!({ "input": "in.mp4" })).is_err()
    );
  }
}
