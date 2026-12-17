use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::thread;
use std::time::Duration;
use tauri::AppHandle;

const PREFERRED_PORT: u16 = 17492;
const API_UPSTREAM: &str = env!("ARCTUNE_API_UPSTREAM");

/// Start a lightweight localhost HTTP server backed by Tauri's embedded `AssetResolver`,
/// plus a same-origin `/api/*` proxy to the configured hosted backend (`ARCTUNE_API_UPSTREAM`).
/// Serving via `http://localhost:<port>/` preserves `localStorage` across restarts, avoids CORS
/// issues, and ensures YouTube IFrame accepts licensed music video embeds cleanly on WebView2.
pub fn start_local_asset_server(app: AppHandle) -> Result<u16, String> {
    let listener_v4 = TcpListener::bind(("127.0.0.1", PREFERRED_PORT))
        .or_else(|_| TcpListener::bind(("127.0.0.1", 0)))
        .map_err(|err| format!("Failed to bind local asset server: {err}"))?;

    let port = listener_v4
        .local_addr()
        .map_err(|err| format!("Failed to read local server address: {err}"))?
        .port();

    spawn_accept_loop(listener_v4, app.clone());

    // Also bind IPv6 loopback on the same port when available so `localhost` resolves in <1ms.
    if let Ok(listener_v6) = TcpListener::bind(("::1", port)) {
        spawn_accept_loop(listener_v6, app);
    }

    Ok(port)
}

fn spawn_accept_loop(listener: TcpListener, app: AppHandle) {
    thread::spawn(move || {
        for stream in listener.incoming() {
            let Ok(stream) = stream else {
                continue;
            };
            let handle = app.clone();
            thread::spawn(move || {
                handle_connection(stream, &handle);
            });
        }
    });
}

fn handle_connection(mut stream: TcpStream, app: &AppHandle) {
    let mut reader = BufReader::new(&stream);
    let mut request_line = String::new();
    if reader.read_line(&mut request_line).is_err() || request_line.is_empty() {
        return;
    }

    // Drain remaining HTTP headers cleanly.
    loop {
        let mut header_line = String::new();
        match reader.read_line(&mut header_line) {
            Ok(0) | Err(_) => break,
            Ok(_) => {
                if header_line == "\r\n" || header_line == "\n" {
                    break;
                }
            }
        }
    }

    let mut parts = request_line.split_whitespace();
    let method = parts.next().unwrap_or("GET");
    let raw_target = parts.next().unwrap_or("/");
    let path_without_query = raw_target.split(['?', '#']).next().unwrap_or("/");

    if method == "POST" && path_without_query == "/_desktop/open-release" {
        let mut body_buf = [0u8; 1024];
        let mut body_len = 0usize;
        if let Ok(read_n) = reader.read(&mut body_buf) {
            body_len = read_n;
        }
        handle_open_release_post(&mut stream, &body_buf[..body_len]);
        return;
    }

    if method != "GET" && method != "HEAD" {
        let _ = write_response(
            &mut stream,
            405,
            "text/plain; charset=utf-8",
            b"Method Not Allowed",
            method == "HEAD",
        );
        return;
    }

    if path_without_query == "/_desktop/info" {
        let payload = format!(
            r#"{{"isDesktop":true,"version":"{}","platform":"{}","arch":"{}","nativeUpdaterEnabled":false}}"#,
            env!("CARGO_PKG_VERSION"),
            std::env::consts::OS,
            std::env::consts::ARCH
        );
        let _ = write_response(
            &mut stream,
            200,
            "application/json; charset=utf-8",
            payload.as_bytes(),
            method == "HEAD",
        );
        return;
    }

    if path_without_query.starts_with("/api/") {
        proxy_api_request(&mut stream, raw_target, method == "HEAD");
        return;
    }

    let clean_path = sanitize_path(path_without_query);

    let resolver = app.asset_resolver();
    if let Some((asset_path, asset)) = resolve_static_asset(&resolver, &clean_path) {
        let cache_control = if asset_path.starts_with("_next/static/") {
            "public, max-age=31536000, immutable"
        } else {
            "no-cache"
        };
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: {}\r\nContent-Length: {}\r\nCache-Control: {}\r\nReferrer-Policy: strict-origin-when-cross-origin\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n",
            asset.mime_type,
            asset.bytes.len(),
            cache_control
        );
        let _ = stream.write_all(header.as_bytes());
        if method != "HEAD" {
            let _ = stream.write_all(&asset.bytes);
        }
        let _ = stream.flush();
        return;
    }

    if !clean_path.ends_with(".txt") {
        if let Some(not_found) = resolver.get("404.html".to_string()) {
            let _ = write_response(
                &mut stream,
                404,
                &not_found.mime_type,
                &not_found.bytes,
                method == "HEAD",
            );
            return;
        }
    }

    let _ = write_response(
        &mut stream,
        404,
        "text/plain; charset=utf-8",
        b"Not Found",
        method == "HEAD",
    );
}

fn proxy_api_request(stream: &mut TcpStream, raw_target: &str, head_only: bool) {
    let upstream_base = API_UPSTREAM.trim().trim_end_matches('/');
    if upstream_base.is_empty() {
        let body = br#"{"ok":false,"error":{"code":"API_UPSTREAM_UNSET","message":"Desktop API upstream URL is not configured."}}"#;
        let _ = write_response(stream, 503, "application/json; charset=utf-8", body, head_only);
        return;
    }

    let target_url = format!("{upstream_base}{raw_target}");
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(12))
        .build();

    let result = agent
        .get(&target_url)
        .set("Accept", "application/json")
        .call();

    match result {
        Ok(resp) => forward_ureq_response(stream, resp, head_only),
        Err(ureq::Error::Status(_, resp)) => forward_ureq_response(stream, resp, head_only),
        Err(err) => {
            let msg = format!("{err}").replace('"', "'");
            let body = format!(
                r#"{{"ok":false,"error":{{"code":"UPSTREAM_UNREACHABLE","message":"Failed to reach ArcTune backend: {msg}"}}}}"#
            );
            let _ = write_response(
                stream,
                502,
                "application/json; charset=utf-8",
                body.as_bytes(),
                head_only,
            );
        }
    }
}

fn forward_ureq_response(stream: &mut TcpStream, resp: ureq::Response, head_only: bool) {
    let status = resp.status();
    let content_type = resp
        .header("content-type")
        .unwrap_or("application/json; charset=utf-8")
        .to_string();

    let mut body = Vec::new();
    let mut reader = resp.into_reader().take(8 * 1024 * 1024);
    if reader.read_to_end(&mut body).is_err() {
        let err_body = br#"{"ok":false,"error":{"code":"UPSTREAM_READ_FAILED","message":"Failed to read backend response."}}"#;
        let _ = write_response(stream, 502, "application/json; charset=utf-8", err_body, head_only);
        return;
    }

    let _ = write_response(stream, status, &content_type, &body, head_only);
}

fn write_response(
    stream: &mut TcpStream,
    status: u16,
    mime_type: &str,
    body: &[u8],
    head_only: bool,
) -> std::io::Result<()> {
    let reason = match status {
        200 => "OK",
        400 => "Bad Request",
        401 => "Unauthorized",
        403 => "Forbidden",
        404 => "Not Found",
        405 => "Method Not Allowed",
        429 => "Too Many Requests",
        502 => "Bad Gateway",
        503 => "Service Unavailable",
        _ => "Response",
    };
    let header = format!(
        "HTTP/1.1 {status} {reason}\r\nContent-Type: {mime_type}\r\nContent-Length: {}\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n",
        body.len()
    );
    stream.write_all(header.as_bytes())?;
    if !head_only {
        stream.write_all(body)?;
    }
    stream.flush()
}

fn is_trusted_release_url(url: &str) -> bool {
    let trimmed = url.trim();
    if trimmed.len() > 260 || !trimmed.starts_with("https://github.com/sirsurya-sy/ArcTune/releases") {
        return false;
    }
    trimmed.chars().all(|ch| ch.is_ascii_alphanumeric() || "-._~:/?#[]@!$&'()*+,;=%".contains(ch))
}

fn open_external_url(url: &str) -> std::io::Result<()> {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", url])
            .spawn()?;
        return Ok(());
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open").arg(url).spawn()?;
        return Ok(());
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open").arg(url).spawn()?;
        return Ok(());
    }
}

fn handle_open_release_post(stream: &mut TcpStream, body: &[u8]) {
    let fallback_url = "https://github.com/sirsurya-sy/ArcTune/releases/latest";
    let parsed_url = serde_json::from_slice::<serde_json::Value>(body)
        .ok()
        .and_then(|v| v.get("url").and_then(|u| u.as_str()).map(|s| s.to_string()))
        .unwrap_or_else(|| fallback_url.to_string());

    if !is_trusted_release_url(&parsed_url) {
        let err_body = br#"{"ok":false,"error":"Untrusted release URL"}"#;
        let _ = write_response(stream, 400, "application/json; charset=utf-8", err_body, false);
        return;
    }

    match open_external_url(&parsed_url) {
        Ok(()) => {
            let ok_body = br#"{"ok":true}"#;
            let _ = write_response(stream, 200, "application/json; charset=utf-8", ok_body, false);
        }
        Err(_) => {
            let err_body = br#"{"ok":false,"error":"Failed to open browser"}"#;
            let _ = write_response(stream, 500, "application/json; charset=utf-8", err_body, false);
        }
    }
}

fn sanitize_path(raw_path: &str) -> String {
    let decoded = percent_decode(raw_path);
    let segments: Vec<&str> = decoded
        .trim_start_matches('/')
        .split('/')
        .filter(|seg| !seg.is_empty() && *seg != "." && *seg != "..")
        .collect();
    segments.join("/")
}

fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let (Some(hi), Some(lo)) = (hex_val(bytes[i + 1]), hex_val(bytes[i + 2])) {
                out.push((hi << 4) | lo);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn hex_val(byte: u8) -> Option<u8> {
    match byte {
        b'0'..=b'9' => Some(byte - b'0'),
        b'a'..=b'f' => Some(byte - b'a' + 10),
        b'A'..=b'F' => Some(byte - b'A' + 10),
        _ => None,
    }
}

fn is_html_bytes(bytes: &[u8]) -> bool {
    let sample = std::str::from_utf8(&bytes[..bytes.len().min(64)])
        .unwrap_or("")
        .trim_start()
        .to_ascii_lowercase();
    sample.starts_with("<!doctype") || sample.starts_with("<html")
}

fn resolve_static_asset(
    resolver: &tauri::AssetResolver<tauri::Wry>,
    clean_path: &str,
) -> Option<(String, tauri::Asset)> {
    let mut candidates = Vec::new();
    if clean_path.is_empty() {
        candidates.push("index.html".to_string());
    } else if clean_path.ends_with(".txt") {
        candidates.push(clean_path.to_string());
        // Map Next.js 16 dot-joined RSC segment requests (`__next.settings.__PAGE__.txt`)
        // to nested directory output (`__next.settings/__PAGE__.txt`) as a fallback.
        if let Some(pos) = clean_path.find("__next.") {
            let prefix = &clean_path[..pos];
            let tail = &clean_path[pos..];
            if let Some(dot_idx) = tail["__next.".len()..].find('.') {
                let split_at = "__next.".len() + dot_idx;
                let nested = format!("{}{}/{}", prefix, &tail[..split_at], &tail[split_at + 1..]);
                candidates.push(nested);
            }
        }
    } else {
        candidates.push(clean_path.to_string());
        candidates.push(format!("{clean_path}/index.html"));
        if !clean_path.contains('.') {
            candidates.push(format!("{clean_path}.html"));
        }
    }

    let expect_non_html = clean_path.ends_with(".txt") || clean_path.ends_with(".js") || clean_path.ends_with(".css");

    for candidate in candidates {
        if let Some(asset) = resolver.get(candidate.clone()) {
            if expect_non_html && is_html_bytes(&asset.bytes) {
                continue;
            }
            return Some((candidate, asset));
        }
    }

    None
}
