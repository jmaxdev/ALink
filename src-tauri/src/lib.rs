mod otp;
mod vault;

use otp::{
    AddAccountInput, OtpSettings, OtpViewItem, compute_view_items,
    create_account, current_unix_timestamp,
};
use vault::{ImportPreview, ImportResult, VaultState, VaultStatus};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, State};

type SharedVault = Mutex<VaultState>;

fn lock_error() -> String {
    "Error de bloqueo del almacén".to_string()
}

fn emit_accounts_tick(app: &AppHandle, accounts: &[otp::OtpAccount]) {
    let items = compute_view_items(accounts, current_unix_timestamp());
    let _ = app.emit("otp:tick", items);
}

#[tauri::command]
fn get_vault_status(state: State<'_, SharedVault>) -> Result<VaultStatus, String> {
    let guard = state.lock().map_err(|_| lock_error())?;
    Ok(guard.status())
}

#[tauri::command]
fn setup_vault(
    password: String,
    remember_device: bool,
    state: State<'_, SharedVault>,
) -> Result<VaultStatus, String> {
    let mut guard = state.lock().map_err(|_| lock_error())?;
    guard.setup_vault(password, remember_device)
}

#[tauri::command]
fn unlock_vault(
    password: String,
    remember_device: bool,
    state: State<'_, SharedVault>,
) -> Result<VaultStatus, String> {
    let mut guard = state.lock().map_err(|_| lock_error())?;
    guard.unlock_vault(password, remember_device)
}

#[tauri::command]
fn unlock_vault_with_device(state: State<'_, SharedVault>) -> Result<VaultStatus, String> {
    let mut guard = state.lock().map_err(|_| lock_error())?;
    guard.unlock_with_device()
}

#[tauri::command]
fn lock_vault(app: AppHandle, state: State<'_, SharedVault>) -> Result<VaultStatus, String> {
    let mut guard = state.lock().map_err(|_| lock_error())?;
    guard.lock();
    let status = guard.status();
    drop(guard);
    let _ = app.emit("vault:locked", status.clone());
    Ok(status)
}

#[tauri::command]
fn reset_vault(app: AppHandle, state: State<'_, SharedVault>) -> Result<VaultStatus, String> {
    let mut guard = state.lock().map_err(|_| lock_error())?;
    let status = guard.reset_vault()?;
    drop(guard);
    let _ = app.emit("vault:locked", status.clone());
    Ok(status)
}

#[tauri::command]
fn set_remember_device(
    enabled: bool,
    state: State<'_, SharedVault>,
) -> Result<VaultStatus, String> {
    let mut guard = state.lock().map_err(|_| lock_error())?;
    guard.set_remember_device(enabled)
}

#[tauri::command]
fn set_auto_lock_seconds(
    seconds: u64,
    state: State<'_, SharedVault>,
) -> Result<VaultStatus, String> {
    let mut guard = state.lock().map_err(|_| lock_error())?;
    guard.set_auto_lock_seconds(seconds)
}

#[tauri::command]
fn change_master_password(
    current_password: String,
    new_password: String,
    state: State<'_, SharedVault>,
) -> Result<(), String> {
    let mut guard = state.lock().map_err(|_| lock_error())?;
    guard.change_master_password(current_password, new_password)
}

#[tauri::command]
fn vault_activity(state: State<'_, SharedVault>) -> Result<(), String> {
    let mut guard = state.lock().map_err(|_| lock_error())?;
    guard.touch_activity();
    Ok(())
}

#[tauri::command]
fn get_otp_codes(state: State<'_, SharedVault>) -> Result<Vec<OtpViewItem>, String> {
    let guard = state.lock().map_err(|_| lock_error())?;
    guard.view_items(current_unix_timestamp())
}

#[tauri::command]
fn add_otp_account(
    input: AddAccountInput,
    app: AppHandle,
    state: State<'_, SharedVault>,
) -> Result<OtpViewItem, String> {
    let account = create_account(input)?;
    let accounts_snapshot = {
        let mut guard = state.lock().map_err(|_| lock_error())?;
        guard.add_account(account.clone())?
    };

    emit_accounts_tick(&app, &accounts_snapshot);

    compute_view_items(&[account], current_unix_timestamp())
        .into_iter()
        .next()
        .ok_or_else(|| "No se pudo generar el código inicial".to_string())
}

#[tauri::command]
fn delete_otp_account(
    id: String,
    app: AppHandle,
    state: State<'_, SharedVault>,
) -> Result<(), String> {
    let accounts_snapshot = {
        let mut guard = state.lock().map_err(|_| lock_error())?;
        guard.delete_account(&id)?
    };

    emit_accounts_tick(&app, &accounts_snapshot);
    Ok(())
}

#[tauri::command]
fn get_settings(state: State<'_, SharedVault>) -> Result<OtpSettings, String> {
    let guard = state.lock().map_err(|_| lock_error())?;
    guard.snapshot_settings()
}

#[tauri::command]
fn update_settings(
    settings: OtpSettings,
    state: State<'_, SharedVault>,
) -> Result<OtpSettings, String> {
    let mut guard = state.lock().map_err(|_| lock_error())?;
    guard.update_settings(settings)
}

#[tauri::command]
fn export_accounts(path: String, state: State<'_, SharedVault>) -> Result<usize, String> {
    let mut guard = state.lock().map_err(|_| lock_error())?;
    guard.export_accounts(&path)
}

#[tauri::command]
fn inspect_import_file(
    path: String,
    state: State<'_, SharedVault>,
) -> Result<ImportPreview, String> {
    let guard = state.lock().map_err(|_| lock_error())?;
    guard.inspect_import_file(&path)
}

#[tauri::command]
fn import_accounts(
    path: String,
    password: Option<String>,
    app: AppHandle,
    state: State<'_, SharedVault>,
) -> Result<ImportResult, String> {
    let (result, accounts_snapshot) = {
        let mut guard = state.lock().map_err(|_| lock_error())?;
        let result = guard.import_accounts(&path, password)?;
        (result, guard.snapshot_accounts()?)
    };
    emit_accounts_tick(&app, &accounts_snapshot);
    Ok(result)
}

#[tauri::command]
fn create_backup(
    path: String,
    password: String,
    state: State<'_, SharedVault>,
) -> Result<usize, String> {
    let mut guard = state.lock().map_err(|_| lock_error())?;
    guard.create_backup(&path, password)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let data_dir = app
                .path()
                .app_data_dir()
                .unwrap_or_else(|_| std::env::temp_dir().join("alink"));
            let vault = VaultState::load(data_dir);
            app.manage(Mutex::new(vault));

            let handle = app.handle().clone();
            thread::spawn(move || loop {
                thread::sleep(Duration::from_secs(1));
                let state = handle.state::<SharedVault>();
                let outcome = {
                    let mut guard = match state.lock() {
                        Ok(guard) => guard,
                        Err(_) => continue,
                    };
                    if guard.auto_lock_due() {
                        guard.lock();
                        Ok(Err(guard.status()))
                    } else {
                        guard
                            .view_items(current_unix_timestamp())
                            .map(Ok)
                    }
                };

                match outcome {
                    Ok(Ok(items)) => {
                        let _ = handle.emit("otp:tick", items);
                    }
                    Ok(Err(status)) => {
                        let _ = handle.emit("vault:locked", status);
                    }
                    Err(_) => {}
                }
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_vault_status,
            setup_vault,
            unlock_vault,
            unlock_vault_with_device,
            lock_vault,
            reset_vault,
            set_remember_device,
            set_auto_lock_seconds,
            change_master_password,
            vault_activity,
            get_otp_codes,
            add_otp_account,
            delete_otp_account,
            get_settings,
            update_settings,
            export_accounts,
            inspect_import_file,
            import_accounts,
            create_backup
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
