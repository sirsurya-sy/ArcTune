mod local_server;

use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};

#[cfg(target_os = "windows")]
fn set_webview_memory_level(window: &WebviewWindow, low: bool) {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
        COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
    };
    use windows_core::Interface;

    let _ = window.with_webview(move |webview| unsafe {
        if let Ok(core) = webview.controller().CoreWebView2() {
            if let Ok(wv19) = core.cast::<ICoreWebView2_19>() {
                let level = if low {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
                } else {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
                };
                let _ = wv19.SetMemoryUsageTargetLevel(level);
            }
        }
    });
}

#[cfg(not(target_os = "windows"))]
fn set_webview_memory_level(_window: &WebviewWindow, _low: bool) {}

fn focus_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        set_webview_memory_level(&window, false);
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn toggle_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let visible = window.is_visible().unwrap_or(true);
        let minimized = window.is_minimized().unwrap_or(false);
        if visible && !minimized {
            set_webview_memory_level(&window, true);
            let _ = window.hide();
        } else {
            focus_main_window(app);
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            focus_main_window(app);
        }))
        .setup(|app| {
            let app_handle = app.handle().clone();

            let webview_url = if cfg!(debug_assertions) {
                WebviewUrl::App("index.html".into())
            } else {
                let port = local_server::start_local_asset_server(app_handle.clone())
                    .map_err(|err| std::io::Error::new(std::io::ErrorKind::Other, err))?;
                let parsed: tauri::Url = format!("http://localhost:{port}/")
                    .parse()
                    .map_err(|err| std::io::Error::new(std::io::ErrorKind::InvalidInput, format!("{err}")))?;
                WebviewUrl::External(parsed)
            };

            let mut window_builder = WebviewWindowBuilder::new(app, "main", webview_url)
                .title("ArcTune")
                .inner_size(1240.0, 800.0)
                .min_inner_size(720.0, 520.0)
                .center();

            #[cfg(target_os = "windows")]
            {
                window_builder = window_builder.additional_browser_args(
                    "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,BackForwardCache,Translate,OptimizationHints,MediaRouter,DialMediaRouteProvider --enable-low-end-device-mode --renderer-process-limit=2 --num-raster-threads=1 --disable-gpu-shader-disk-cache --disk-cache-size=20971520 --media-cache-size=20971520 --js-flags=--optimize-for-size",
                );
            }

            window_builder.build()?;

            let toggle_item = MenuItem::with_id(app, "toggle", "Show / Hide ArcTune", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit ArcTune", true, None::<&str>)?;
            let tray_menu = Menu::with_items(app, &[&toggle_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::with_id("arctune-tray")
                .tooltip("ArcTune")
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "toggle" => toggle_main_window(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        toggle_main_window(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            tray_builder.build(app)?;

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running ArcTune desktop application");
}
