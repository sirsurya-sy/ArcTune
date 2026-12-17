use std::fs;
use std::path::Path;

fn read_env_value(file_path: &Path, target_key: &str) -> Option<String> {
    let contents = fs::read_to_string(file_path).ok()?;
    for line in contents.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        if let Some((key, val)) = trimmed.split_once('=') {
            if key.trim() == target_key {
                let cleaned = val
                    .trim()
                    .trim_matches('"')
                    .trim_matches('\'')
                    .trim_end_matches('/')
                    .to_string();
                if !cleaned.is_empty() {
                    return Some(cleaned);
                }
            }
        }
    }
    None
}

fn main() {
    println!("cargo:rerun-if-env-changed=ARCTUNE_API_UPSTREAM");
    println!("cargo:rerun-if-env-changed=NEXT_PUBLIC_API_BASE_URL");
    println!("cargo:rerun-if-changed=../.env.local");
    println!("cargo:rerun-if-changed=../.env");

    let upstream = std::env::var("ARCTUNE_API_UPSTREAM")
        .ok()
        .or_else(|| std::env::var("NEXT_PUBLIC_API_BASE_URL").ok())
        .map(|s| s.trim().trim_end_matches('/').to_string())
        .filter(|s| !s.is_empty())
        .or_else(|| read_env_value(Path::new("../.env.local"), "NEXT_PUBLIC_API_BASE_URL"))
        .or_else(|| read_env_value(Path::new("../.env"), "NEXT_PUBLIC_API_BASE_URL"))
        .unwrap_or_default();

    println!("cargo:rustc-env=ARCTUNE_API_UPSTREAM={upstream}");
    tauri_build::build();
}
