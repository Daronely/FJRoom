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
        UI::{Shell::ShellExecuteW, WindowsAndMessaging::*},
    },
};

thread_local! {
    static VISIBLE: Cell<bool> = const { Cell::new(true) };
    static VIEW: RefCell<Option<ICoreWebView2Controller>> = const { RefCell::new(None) };
}

unsafe fn resize(hwnd: HWND, controller: &ICoreWebView2Controller) -> windows::core::Result<()> {
    let mut area = RECT::default();
    GetClientRect(hwnd, &mut area)?;
    controller.SetBounds(area)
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
        WM_DPICHANGED => {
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
    let mut token = 0;
    web.add_NavigationStarting(
        &NavigationStartingEventHandler::create(Box::new(|_, args| {
            if let Some(a) = args {
                let mut uri = PWSTR::null();
                a.Uri(&mut uri)?;
                let uri = take_pwstr(uri);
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
    // Leave first-party microphone and clipboard prompts to the runtime.
    web.add_PermissionRequested(
        &PermissionRequestedEventHandler::create(Box::new(|_, args| {
            if let Some(a) = args {
                let mut uri = PWSTR::null();
                a.Uri(&mut uri)?;
                if !trusted(&take_pwstr(uri)) {
                    a.SetState(COREWEBVIEW2_PERMISSION_STATE_DENY)?;
                }
            }
            Ok(())
        })),
        &mut token,
    )?;
    resize(hwnd, &c)?;
    c.SetIsVisible(true)?;
    VIEW.with(|s| s.replace(Some(c)));
    web.Navigate(&HSTRING::from(HOME))?;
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
    attach(hwnd)?;
    let _ = ShowWindow(hwnd, SW_SHOW);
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
