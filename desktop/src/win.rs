use super::{external, trusted, HOME};
use std::{
    cell::{Cell, RefCell},
    sync::mpsc,
};
use webview2_com::{Microsoft::Web::WebView2::Win32::*, *};
use windows::{
    core::{w, Interface, BOOL, HSTRING, PCWSTR, PWSTR},
    Win32::{
        Foundation::*,
        System::{Com::*, LibraryLoader::GetModuleHandleW},
        UI::{
            HiDpi::*,
            Input::KeyboardAndMouse::{GetKeyState, VK_CONTROL, VK_MENU, VK_SHIFT},
            Shell::ShellExecuteW,
            WindowsAndMessaging::*,
        },
    },
};

thread_local! {
    static INTERNAL: Cell<bool> = const { Cell::new(false) };
    static VISIBLE: Cell<bool> = const { Cell::new(true) };
    static VIEW: RefCell<Option<ICoreWebView2Controller>> = const { RefCell::new(None) };
}

unsafe fn resize(hwnd: HWND, controller: &ICoreWebView2Controller) -> windows::core::Result<()> {
    let mut area = RECT::default();
    GetClientRect(hwnd, &mut area)?;
    controller.SetBounds(area)
}

const MIC_ACCESS: usize = 0x1100;
const MIC_RESET: usize = 0x1110;
const MIC_ERROR: u32 = WM_APP + 1;
const CONNECTION_ERROR: u32 = WM_APP + 2;

unsafe fn connection(web: &ICoreWebView2, failed: bool) -> windows::core::Result<()> {
    let html = include_str!("connect.html")
        .replace(
            "MARK_SVG",
            include_str!("../../public/assets/v9/voice93.svg"),
        )
        .replace("LOAD_ERROR", if failed { "true" } else { "false" });
    INTERNAL.with(|flag| flag.set(true));
    web.NavigateToString(&HSTRING::from(html))
}

unsafe fn title_icon(hwnd: HWND) {
    let size = GetSystemMetricsForDpi(SM_CXSMICON, GetDpiForWindow(hwnd));
    if let Ok(handle) = LoadImageW(
        Some(HINSTANCE(GetModuleHandleW(None).unwrap_or_default().0)),
        PCWSTR(101 as *const u16),
        IMAGE_ICON,
        size,
        size,
        LR_SHARED,
    ) {
        SendMessageW(
            hwnd,
            WM_SETICON,
            Some(WPARAM(ICON_SMALL as usize)),
            Some(LPARAM(handle.0 as isize)),
        );
    }
}

unsafe fn set_mic(hwnd: HWND, reset: bool) -> windows::core::Result<()> {
    let state = if reset {
        COREWEBVIEW2_PERMISSION_STATE_DEFAULT
    } else {
        match MessageBoxW(Some(hwnd),w!("Always allow microphone access for https://fj.jx3.ir?\nYes = allow, No = block, Cancel = keep current setting.\n\nاجازهٔ دائمی میکروفون برای FJRoom؟\nبله برای اجازه، خیر برای مسدود کردن، لغو برای خروج بدون تغییر"),w!("FJRoom · Microphone"),MB_YESNOCANCEL|MB_DEFBUTTON3|MB_ICONQUESTION) {
            IDYES=>COREWEBVIEW2_PERMISSION_STATE_ALLOW,
            IDNO=>COREWEBVIEW2_PERMISSION_STATE_DENY,
            _=>return Ok(())
        }
    };
    let controller = VIEW.with(|s| s.borrow().clone()).ok_or(E_FAIL)?;
    let profile = controller
        .CoreWebView2()?
        .cast::<ICoreWebView2_13>()?
        .Profile()?
        .cast::<ICoreWebView2Profile4>()?;
    profile.SetPermissionState(
        COREWEBVIEW2_PERMISSION_KIND_MICROPHONE,
        &HSTRING::from(HOME),
        state,
        &SetPermissionStateCompletedHandler::create(Box::new(move |result| {
            if result.is_err() {
                let _ = PostMessageW(Some(hwnd), MIC_ERROR, WPARAM(0), LPARAM(0));
            }
            Ok(())
        })),
    )
}

unsafe extern "system" fn proc(hwnd: HWND, msg: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
    match msg {
        WM_SIZE | WM_MOVE | WM_SETFOCUS => {
            // Do not hold a RefCell borrow across reentrant COM calls.
            let view = VIEW.with(|s| s.borrow().clone());
            if let Some(c) = view {
                match msg {
                    WM_SIZE => {
                        let visible = wp.0 != SIZE_MINIMIZED as usize;
                        if visible {
                            let _ = resize(hwnd, &c);
                        }
                        // WM_SIZE fires for every step of a drag. Notify WebView2 only
                        // on minimize/restore. Never suspend a live voice connection.
                        if VISIBLE.with(|state| state.replace(visible)) != visible {
                            let _ = c.SetIsVisible(visible);
                            if let Ok(view) = c
                                .CoreWebView2()
                                .and_then(|web| web.cast::<ICoreWebView2_19>())
                            {
                                let level = if visible {
                                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
                                } else {
                                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
                                };
                                let _ = view.SetMemoryUsageTargetLevel(level);
                            }
                        }
                    }
                    WM_MOVE => {
                        let _ = c.NotifyParentWindowPositionChanged();
                    }
                    _ => {
                        let _ = c.MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
                    }
                }
            }
        }
        WM_SYSCOMMAND if matches!(wp.0 & 0xfff0, MIC_ACCESS | MIC_RESET) => {
            if set_mic(hwnd, wp.0 & 0xfff0 == MIC_RESET).is_err() {
                let _ = PostMessageW(Some(hwnd), MIC_ERROR, WPARAM(0), LPARAM(0));
            }
        }
        WM_TIMER if wp.0 == 73 => {
            let _ = KillTimer(Some(hwnd), 73);
            let controller = VIEW.with(|s| s.borrow().clone());
            if let Some(c) = controller {
                if let Ok(web) = c.CoreWebView2() {
                    if web.Navigate(&HSTRING::from(HOME)).is_err() {
                        let _ = connection(&web, true);
                    }
                }
            }
        }
        CONNECTION_ERROR => {
            let controller = VIEW.with(|s| s.borrow().clone());
            if let Some(c) = controller {
                if let Ok(web) = c.CoreWebView2() {
                    let _ = connection(&web, true);
                }
            }
        }
        MIC_ERROR => {
            MessageBoxW(Some(hwnd),w!("Could not save the permission. Update WebView2 and try again.\nذخیره نشد. WebView2 را به‌روز کن."),w!("FJRoom"),MB_OK|MB_ICONWARNING);
        }
        WM_DPICHANGED => {
            title_icon(hwnd);
            let r = &*(lp.0 as *const RECT);
            let _ = SetWindowPos(
                hwnd,
                None,
                r.left,
                r.top,
                r.right - r.left,
                r.bottom - r.top,
                SWP_NOZORDER | SWP_NOACTIVATE,
            );
        }
        WM_DESTROY => {
            let controller = VIEW.with(|s| s.borrow_mut().take());
            if let Some(c) = controller {
                let _ = c.Close();
            }
            PostQuitMessage(0);
        }
        _ => return DefWindowProcW(hwnd, msg, wp, lp),
    }
    LRESULT(0)
}

unsafe fn open_link(uri: &str, clicked: bool) {
    if external(uri, clicked) {
        let _ = ShellExecuteW(
            None,
            w!("open"),
            &HSTRING::from(uri),
            None,
            None,
            SW_SHOWNORMAL,
        );
    }
}

unsafe fn attach(hwnd: HWND) -> webview2_com::Result<()> {
    let folder = std::env::var_os("LOCALAPPDATA").ok_or(E_FAIL)?;
    let folder = HSTRING::from(
        std::path::PathBuf::from(folder)
            .join("FJRoom")
            .join("Profile")
            .as_path(),
    );
    // Use one result channel per COM operation; the UI thread continues pumping messages.
    let (tx, rx) = mpsc::channel();
    let ready =
        CreateCoreWebView2EnvironmentCompletedHandler::create(Box::new(move |result, env| {
            let _ = tx.send(result.and_then(|_| env.ok_or_else(|| E_POINTER.into())));
            Ok(())
        }));
    CreateCoreWebView2EnvironmentWithOptions(PCWSTR::null(), &folder, None, &ready)?;
    let env = wait_with_pump(rx)??;

    let (tx, rx) = mpsc::channel();
    let ready = CreateCoreWebView2ControllerCompletedHandler::create(Box::new(
        move |result, controller| {
            let _ = tx.send(result.and_then(|_| controller.ok_or_else(|| E_POINTER.into())));
            Ok(())
        },
    ));
    env.CreateCoreWebView2Controller(hwnd, &ready)?;
    let c = wait_with_pump(rx)??;
    let web = c.CoreWebView2()?;
    let settings = web.Settings()?;
    settings.SetAreHostObjectsAllowed(false)?;
    settings.SetIsWebMessageEnabled(false)?;
    settings.SetIsStatusBarEnabled(false)?;
    settings.SetIsBuiltInErrorPageEnabled(false)?;
    let ua_settings = settings.cast::<ICoreWebView2Settings2>()?;
    let mut agent = PWSTR::null();
    ua_settings.UserAgent(&mut agent)?;
    ua_settings.SetUserAgent(&HSTRING::from(format!(
        "{} FJRoomWindows/{}",
        take_pwstr(agent),
        env!("CARGO_PKG_VERSION")
    )))?;
    let mut token = 0;
    web.add_NavigationCompleted(
        &NavigationCompletedEventHandler::create(Box::new(move |_, args| {
            if let Some(args) = args {
                let mut success = BOOL::default();
                args.IsSuccess(&mut success)?;
                let mut status = COREWEBVIEW2_WEB_ERROR_STATUS_UNKNOWN;
                args.WebErrorStatus(&mut status)?;
                let mut http = 0;
                if let Ok(a) = args.cast::<ICoreWebView2NavigationCompletedEventArgs2>() {
                    let _ = a.HttpStatusCode(&mut http);
                }
                if (!success.as_bool() || http >= 400)
                    && status != COREWEBVIEW2_WEB_ERROR_STATUS_OPERATION_CANCELED
                {
                    let _ = PostMessageW(Some(hwnd), CONNECTION_ERROR, WPARAM(0), LPARAM(0));
                }
            }
            Ok(())
        })),
        &mut token,
    )?;
    web.add_NavigationStarting(
        &NavigationStartingEventHandler::create(Box::new(|_, args| {
            if let Some(a) = args {
                let mut uri = PWSTR::null();
                a.Uri(&mut uri)?;
                let uri = take_pwstr(uri);
                // NavigateToString can report an internal data URI. Only accept the
                // next host-initiated document, never a data link from the page.
                let local = INTERNAL.with(|flag| flag.replace(false));
                if local && (uri == "about:blank" || uri.starts_with("data:text/html")) {
                    return Ok(());
                }
                if !trusted(&uri) {
                    a.SetCancel(true)?;
                    let mut clicked = BOOL::default();
                    a.IsUserInitiated(&mut clicked)?;
                    open_link(&uri, clicked.as_bool());
                }
            }
            Ok(())
        })),
        &mut token,
    )?;
    web.add_NewWindowRequested(
        &NewWindowRequestedEventHandler::create(Box::new(|_, args| {
            if let Some(a) = args {
                a.SetHandled(true)?;
                let mut clicked = BOOL::default();
                a.IsUserInitiated(&mut clicked)?;
                let mut uri = PWSTR::null();
                a.Uri(&mut uri)?;
                open_link(&take_pwstr(uri), clicked.as_bool());
            }
            Ok(())
        })),
        &mut token,
    )?;
    // Forward soundboard chords to the focused page without swallowing the DOM event.
    c.add_AcceleratorKeyPressed(
        &AcceleratorKeyPressedEventHandler::create(Box::new(|_, args| {
            if let Some(a) = args {
                let mut key = 0;
                a.VirtualKey(&mut key)?;
                if super::pad_key(
                    key,
                    GetKeyState(VK_CONTROL.0 as i32) < 0,
                    GetKeyState(VK_MENU.0 as i32) < 0,
                    GetKeyState(VK_SHIFT.0 as i32) < 0,
                ) {
                    if let Ok(event) = a.cast::<ICoreWebView2AcceleratorKeyPressedEventArgs2>() {
                        event.SetIsBrowserAcceleratorKeyEnabled(false)?;
                    }
                }
            }
            Ok(())
        })),
        &mut token,
    )?;
    // Leave consent to WebView2. Persist microphone decisions in this app profile only.
    web.add_PermissionRequested(
        &PermissionRequestedEventHandler::create(Box::new(|_, args| {
            if let Some(a) = args {
                let mut uri = PWSTR::null();
                a.Uri(&mut uri)?;
                if !trusted(&take_pwstr(uri)) {
                    a.SetState(COREWEBVIEW2_PERMISSION_STATE_DENY)?;
                } else {
                    let mut kind = COREWEBVIEW2_PERMISSION_KIND_UNKNOWN_PERMISSION;
                    a.PermissionKind(&mut kind)?;
                    if kind == COREWEBVIEW2_PERMISSION_KIND_MICROPHONE {
                        if let Ok(request) = a.cast::<ICoreWebView2PermissionRequestedEventArgs3>()
                        {
                            request.SetSavesInProfile(true)?;
                        }
                    }
                }
            }
            Ok(())
        })),
        &mut token,
    )?;
    resize(hwnd, &c)?;
    c.SetIsVisible(true)?;
    VIEW.with(|s| s.replace(Some(c)));
    // Own the first navigation even if local script execution is restricted.
    if connection(&web, false).is_err() || SetTimer(Some(hwnd), 73, 420, None) == 0 {
        web.Navigate(&HSTRING::from(HOME))?;
    }
    Ok(())
}

unsafe fn window() -> webview2_com::Result<()> {
    let instance = HINSTANCE(GetModuleHandleW(None)?.0);
    let class = w!("FJRoomWindow");
    // Share the existing room on relaunch instead of allocating another renderer.
    if let Ok(existing) = FindWindowW(class, w!("FJRoom")) {
        if IsIconic(existing).as_bool() {
            let _ = ShowWindowAsync(existing, SW_RESTORE);
        }
        let _ = SetForegroundWindow(existing);
        return Ok(());
    }
    let wc = WNDCLASSW {
        hInstance: instance,
        lpszClassName: class,
        lpfnWndProc: Some(proc),
        hCursor: LoadCursorW(None, IDC_ARROW)?,
        hIcon: LoadIconW(Some(instance), PCWSTR(101 as *const u16))?,
        ..Default::default()
    };
    if RegisterClassW(&wc) == 0 {
        return Err(E_FAIL.into());
    }
    let hwnd = CreateWindowExW(
        WINDOW_EX_STYLE::default(),
        class,
        w!("FJRoom"),
        WS_OVERLAPPEDWINDOW | WS_CLIPCHILDREN,
        CW_USEDEFAULT,
        CW_USEDEFAULT,
        GetSystemMetrics(SM_CXSCREEN).min(1240),
        GetSystemMetrics(SM_CYSCREEN).min(840),
        None,
        None,
        Some(instance),
        None,
    )?;
    title_icon(hwnd);
    let menu = GetSystemMenu(hwnd, false);
    if !menu.is_invalid() {
        AppendMenuW(menu, MF_SEPARATOR, 0, None)?;
        AppendMenuW(
            menu,
            MF_STRING,
            MIC_ACCESS,
            w!("Microphone access…  /  دسترسی میکروفون"),
        )?;
        AppendMenuW(
            menu,
            MF_STRING,
            MIC_RESET,
            w!("Ask next time  /  دفعه بعد بپرس"),
        )?;
    }
    attach(hwnd)?;
    let _ = ShowWindow(hwnd, SW_SHOW);
    let _ = windows::Win32::UI::Input::KeyboardAndMouse::SetFocus(Some(hwnd));
    let mut msg = MSG::default();
    while GetMessageW(&mut msg, None, 0, 0).0 > 0 {
        let _ = TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }
    Ok(())
}

pub fn run() {
    unsafe {
        let init = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let result = init
            .ok()
            .map_err(webview2_com::Error::from)
            .and_then(|_| window());
        if let Err(e) = result {
            let text=HSTRING::from(format!("FJRoom could not start. Check the Microsoft Edge WebView2 Runtime.\nبرای اجرای برنامه نصب بودن WebView2 را بررسی کنید.\n{e}"));
            MessageBoxW(None, &text, w!("FJRoom"), MB_OK | MB_ICONERROR);
        }
        if init.is_ok() {
            CoUninitialize();
        }
    }
}
