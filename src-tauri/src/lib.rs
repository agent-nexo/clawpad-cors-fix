use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use tauri::Manager;

/// System information returned to the frontend.
#[derive(Debug, Serialize)]
pub struct SystemInfo {
    pub platform: String,
    pub arch: String,
    pub version: String,
    pub hostname: String,
}

/// Fetch system information for display in the ClawPad UI.
#[tauri::command]
pub fn get_system_info() -> SystemInfo {
    SystemInfo {
        platform: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
        hostname: hostname::get()
            .map(|h| h.to_string_lossy().to_string())
            .unwrap_or_else(|_| "unknown".to_string()),
    }
}

/// Health check command — returns true if the backend is alive.
#[tauri::command]
pub fn health_check() -> bool {
    true
}

/// Ping the OpenClaw Gateway to check connectivity.
#[tauri::command]
pub async fn ping_gateway(url: String) -> Result<String, String> {
    let client = reqwest::Client::new();
    let resp = client
        .get(format!("{}/health", url.trim_end_matches('/')))
        .timeout(std::time::Duration::from_secs(5))
        .send()
        .await
        .map_err(|e| format!("Connection failed: {}", e))?;

    if resp.status().is_success() {
        let body = resp.text().await.unwrap_or_default();
        Ok(body)
    } else {
        Err(format!("Gateway returned status: {}", resp.status()))
    }
}

// ─── Generic Gateway Request (CORS-free via Rust) ─────────────────────

/// Arguments for the generic gateway_request command.
#[derive(Debug, Deserialize)]
pub struct GatewayRequestArgs {
    /// Full upstream URL (e.g. https://gateway.example.com/health?token=xxx)
    pub url: String,
    /// HTTP method: GET, POST, PUT, DELETE, PATCH
    pub method: String,
    /// HTTP headers to send (Authorization, Content-Type, etc.)
    pub headers: HashMap<String, String>,
    /// Optional request body (JSON string for POST/PUT)
    pub body: Option<String>,
    /// Timeout in milliseconds (default: 15000)
    pub timeout_ms: Option<u64>,
}

/// Response from the generic gateway_request command.
#[derive(Debug, Serialize)]
pub struct GatewayResponse {
    pub status: u16,
    pub body: String,
    pub headers: HashMap<String, String>,
}

/// Generic HTTP request to the OpenClaw Gateway.
///
/// This runs natively via reqwest — no CORS, no preflight, no browser
/// restrictions. The frontend calls this via `invoke("gateway_request", { ... })`
/// when running inside Tauri.
#[tauri::command]
pub async fn gateway_request(args: GatewayRequestArgs) -> Result<GatewayResponse, String> {
    let client = reqwest::Client::new();
    let timeout = std::time::Duration::from_millis(args.timeout_ms.unwrap_or(15_000));

    let method = args
        .method
        .to_uppercase()
        .parse::<reqwest::Method>()
        .map_err(|e| format!("Invalid HTTP method: {}", e))?;

    let mut builder = client.request(method, &args.url).timeout(timeout);

    // Apply headers
    for (key, value) in &args.headers {
        builder = builder.header(key.as_str(), value.as_str());
    }

    // Apply body
    if let Some(body) = args.body {
        builder = builder.body(body);
    }

    let resp = builder
        .send()
        .await
        .map_err(|e| format!("Request failed: {}", e))?;

    let status = resp.status().as_u16();

    // Collect response headers
    let mut resp_headers = HashMap::new();
    for (key, value) in resp.headers().iter() {
        if let Ok(v) = value.to_str() {
            resp_headers.insert(key.to_string(), v.to_string());
        }
    }

    let body = resp
        .text()
        .await
        .map_err(|e| format!("Failed to read response body: {}", e))?;

    Ok(GatewayResponse {
        status,
        body,
        headers: resp_headers,
    })
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_os::init())
        .invoke_handler(tauri::generate_handler![
            get_system_info,
            health_check,
            ping_gateway,
            gateway_request,
        ])
        .setup(|app| {
            #[cfg(debug_assertions)]
            {
                let window = app.get_webview_window("main").unwrap();
                window.open_devtools();
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running ClawPad");
}
