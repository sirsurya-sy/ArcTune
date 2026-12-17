# ArcTune Packaging, Code Signing, & Update Architecture

## 1. Cross-Platform Installers

Every GitHub tag push (`v*`) triggers [.github/workflows/release.yml](../.github/workflows/release.yml) to build native installers per OS:

- **Windows**: `.msi` (WiX), `-setup.exe` (NSIS), and optional `.msix` (when `WINDOWS_MSIX_PUBLISHER` is configured)
- **macOS**: Universal `.dmg` (Apple Silicon + Intel)
- **Linux**: `.deb` and `.rpm`

Locally on Windows, run:

```bash
npm run tauri:build:win
```

## 2. Digital Code Signing (Windows SmartScreen & macOS Gatekeeper)

Unsigned binaries trigger Windows SmartScreen warnings. Self-signed certificates do **not** bypass SmartScreen for end users. Connect one of the following trusted signing mechanisms in **GitHub Repository → Settings → Secrets and variables → Actions**:

### Option A — Azure Trusted Signing (Recommended for Windows)
- `AZURE_TENANT_ID`
- `AZURE_CLIENT_ID`
- `AZURE_CLIENT_SECRET`
- `AZURE_SIGNING_ENDPOINT` (e.g. `https://eus.codesigning.azure.net/`)
- `AZURE_SIGNING_ACCOUNT`
- `AZURE_SIGNING_PROFILE`

### Option B — Commercial OV / EV Code Signing PFX (Windows)
- `WINDOWS_CERTIFICATE`: Base64-encoded `.pfx` certificate (`[Convert]::ToBase64String([IO.File]::ReadAllBytes("cert.pfx"))`)
- `WINDOWS_CERTIFICATE_PASSWORD`: PFX password
- Optional MSIX: `WINDOWS_MSIX_PUBLISHER` (must match the certificate Subject CN, e.g. `CN=ArcTune`)

### macOS Developer ID Signing & Notarization
- `APPLE_CERTIFICATE`: Base64 Developer ID Application `.p12`
- `APPLE_CERTIFICATE_PASSWORD`
- `APPLE_ID`
- `APPLE_PASSWORD`: App-specific password
- `APPLE_TEAM_ID`

## 3. Update System Overview

- **Single Version Source**: `package.json` + `CHANGELOG.md` feed both `/api/version` (`Cache-Control: no-store`) and `public/version.json`.
- **Automatic Detection**: `UpdateProvider` checks on startup, every 7 minutes, and on focus/tab return (with cooldown).
- **Optional User-Initiated Updates**: Clicking **Later** keeps playback uninterrupted and leaves the current build running; clicking **Update Now** activates any waiting Service Worker, clears browser caches, and reloads cleanly on Web (or opens the official installer release without stopping music on Desktop).
